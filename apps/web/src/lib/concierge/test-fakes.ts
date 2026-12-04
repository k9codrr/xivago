import type { Prisma } from "@prisma/client";
import type { ConciergeData, GeoPoint, MyContextRow, StoredDraft } from "@/lib/concierge/data";
import type { ConciergeDemandRow, ConciergeProviderRow } from "@/lib/concierge/queries";
import type { DraftFields } from "@/lib/concierge/schemas";
import type { TurnMessage } from "@/lib/concierge/agent";
import type { DraftStateStore } from "@/lib/concierge/draft-handlers";
import type { LlmContentBlock } from "@/lib/concierge/llm/types";
import type { ConversationStore, StoredMessageRow } from "@/lib/concierge/store";

/** In-memory ConciergeData for tests and offline evals. Records every call. */

export const NOW = new Date("2026-12-01T10:00:00.000Z");

export function demandRow(over: Partial<ConciergeDemandRow> = {}): ConciergeDemandRow {
  return {
    id: "d1",
    postType: "PROMOTE",
    summary: "GST filing and returns for small businesses",
    budgetMin: 2000,
    budgetMax: 2000,
    priceUnit: "PER_CASE",
    timelineEnd: new Date(NOW.getTime() + 3 * 86_400_000),
    completionTimeline: null,
    completionDate: null,
    status: "OPEN",
    maxSlots: 100,
    categoryParentId: "1",
    categorySubId: "1.2",
    categoryName: "Compliance",
    subCategoryName: "Tax & Financial Advisory",
    categoryProviderId: null,
    customProviderName: null,
    tags: ["gst"],
    lat: 28.5355,
    lng: 77.391,
    locationName: "Sector 18, Noida",
    serviceAreaType: "NEARBY",
    serviceAreas: null,
    serviceRadiusKm: 25,
    serviceOnline: false,
    createdAt: new Date(NOW.getTime() - 2 * 3_600_000),
    authorId: "author1",
    author: { id: "author1", name: "Priya Sharma", isVerified: true, location: "Noida" },
    bids: [],
    ...over,
  };
}

export function providerRow(over: Partial<ConciergeProviderRow> = {}): ConciergeProviderRow {
  return {
    id: "p1",
    name: "Rahul Verma",
    username: "rahulca",
    headline: "Chartered accountant, GST and US tax",
    bio: "15 years of practice.",
    avatarUrl: null,
    companyName: null,
    location: "Noida, Uttar Pradesh",
    services: ["GST"],
    categorySubIds: ["1.2"],
    categoryProviderIds: [],
    isVerified: true,
    profilePrivacy: null,
    trust: [{ tier: "SILVER" }],
    roleStats: [{ avgRating: 4.76, ratingCount: 12 }],
    demands: [],
    ...over,
  };
}

export interface FakeCalls {
  findPosts: Prisma.DemandWhereInput[];
  findProviders: Prisma.UserWhereInput[];
  createDraft: number;
  updateDraft: number;
  geocode: string[];
}

export function fakeData(opts: {
  posts?: ConciergeDemandRow[];
  providers?: Array<ConciergeProviderRow & { isBanned?: boolean }>;
  me?: Partial<MyContextRow>;
  places?: Record<string, GeoPoint>;
  drafts?: StoredDraft[];
} = {}): { data: ConciergeData; calls: FakeCalls; drafts: Map<string, StoredDraft> } {
  const calls: FakeCalls = { findPosts: [], findProviders: [], createDraft: 0, updateDraft: 0, geocode: [] };
  const drafts = new Map<string, StoredDraft>((opts.drafts ?? []).map((d) => [d.id, d]));
  let seq = drafts.size;

  const data: ConciergeData = {
    hiddenStatuses: ["EXPIRED", "FILLED", "CANCELLED"],
    async findPosts(where, take) {
      calls.findPosts.push(where);
      return (opts.posts ?? []).slice(0, take);
    },
    async findPost(id) {
      return (opts.posts ?? []).find((p) => p.id === id) ?? null;
    },
    async findProviders(where, take) {
      calls.findProviders.push(where);
      return (opts.providers ?? []).filter((p) => !p.isBanned).slice(0, take);
    },
    async findProvider(id) {
      const p = (opts.providers ?? []).find((x) => x.id === id);
      return p ? { ...p, isBanned: Boolean(p.isBanned) } : null;
    },
    async getMyContext() {
      return {
        name: "Asha Gupta",
        location: "Delhi",
        interestCategoryIds: ["1"],
        categorySubIds: [],
        creditBalance: 40,
        hasTpin: true,
        openPosts: [],
        ...opts.me,
      };
    },
    async geocode(place) {
      calls.geocode.push(place);
      return opts.places?.[place.toLowerCase()] ?? null;
    },
    async createDraft({ userId, conversationId, postType, fields }) {
      calls.createDraft++;
      const d: StoredDraft = {
        id: `draft${++seq}`,
        userId,
        conversationId,
        postType,
        fields,
        status: "DRAFT",
        demandId: null,
        confirmTokenHash: null,
        confirmExpiresAt: null,
      };
      drafts.set(d.id, d);
      return d;
    },
    async getDraft(id, userId) {
      const d = drafts.get(id);
      return d && d.userId === userId ? d : null;
    },
    async updateDraftFields(id, userId, fields: DraftFields) {
      calls.updateDraft++;
      const d = drafts.get(id);
      if (!d || d.userId !== userId) return null;
      const next = { ...d, fields, status: "DRAFT", confirmTokenHash: null, confirmExpiresAt: null };
      drafts.set(id, next);
      return next;
    },
  };
  return { data, calls, drafts };
}

// ── Stores for the route-level tests ───────────────────────────────────────

export function fakeConversationStore() {
  const conversations = new Map<string, { userId: string; title: string; rows: StoredMessageRow[] }>();
  let seq = 0;
  const store: ConversationStore = {
    async open(userId, conversationId, title) {
      if (conversationId) {
        const c = conversations.get(conversationId);
        return c && c.userId === userId ? { id: conversationId } : null;
      }
      const id = `conv${++seq}`;
      conversations.set(id, { userId, title, rows: [] });
      return { id };
    },
    async history(conversationId) {
      const rows = conversations.get(conversationId)?.rows ?? [];
      return {
        messages: rows.map((r) => ({ role: r.role === "assistant" ? "assistant" : "user", content: r.content as string | LlmContentBlock[] })),
        userTurns: rows.filter((r) => r.role === "user" && typeof r.content === "string").length,
      };
    },
    async append(conversationId, messages: TurnMessage[]) {
      const c = conversations.get(conversationId);
      if (!c) throw new Error("no conversation");
      for (const m of messages) {
        c.rows.push({ id: `m${++seq}`, role: m.role, content: JSON.parse(JSON.stringify(m.content)), uiParts: m.uiParts, createdAt: NOW });
      }
      return c.rows[c.rows.length - 1]!.id;
    },
    async list(userId) {
      return [...conversations.entries()].filter(([, c]) => c.userId === userId).map(([id, c]) => ({ id, title: c.title, updatedAt: NOW }));
    },
    async rows(userId, conversationId) {
      const c = conversations.get(conversationId);
      return c && c.userId === userId ? c.rows : null;
    },
    async clear(userId) {
      let n = 0;
      for (const [id, c] of conversations) {
        if (c.userId !== userId) continue;
        conversations.delete(id);
        n++;
      }
      return n;
    },
  };
  return { store, conversations };
}

export function fakeDraftState(drafts: Map<string, StoredDraft>): DraftStateStore {
  const update = (id: string, userId: string, from: string[], patch: Partial<StoredDraft>) => {
    const d = drafts.get(id);
    if (!d || d.userId !== userId || !from.includes(d.status)) return false;
    drafts.set(id, { ...d, ...patch });
    return true;
  };
  return {
    async setConfirmToken(id, userId, tokenHash, expiresAt) {
      return update(id, userId, ["DRAFT", "CONFIRMED"], { status: "CONFIRMED", confirmTokenHash: tokenHash, confirmExpiresAt: expiresAt });
    },
    async claimForPublish(id, userId, tokenHash) {
      const d = drafts.get(id);
      if (!d || d.confirmTokenHash !== tokenHash) return false;
      return update(id, userId, ["CONFIRMED"], { status: "PUBLISHING" });
    },
    async releaseClaim(id, userId) {
      update(id, userId, ["PUBLISHING"], { status: "CONFIRMED" });
    },
    async markPublished(id, userId, demandId) {
      update(id, userId, ["PUBLISHING"], { status: "PUBLISHED", demandId, confirmTokenHash: null, confirmExpiresAt: null });
    },
    async markDiscarded(id, userId) {
      return update(id, userId, ["DRAFT", "CONFIRMED"], { status: "DISCARDED" });
    },
  };
}
