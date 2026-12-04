import type { Prisma } from "@prisma/client";
import type { ConciergeData, GeoPoint, MyContextRow, StoredDraft } from "@/lib/concierge/data";
import type { ConciergeDemandRow, ConciergeProviderRow } from "@/lib/concierge/queries";
import type { DraftFields } from "@/lib/concierge/schemas";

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
