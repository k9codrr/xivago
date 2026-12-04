import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { HIDDEN_FROM_FEED } from "@/lib/demand-access";
import type { ConciergeData, GeoPoint, StoredDraft } from "@/lib/concierge/data";
import type { DraftStateStore } from "@/lib/concierge/draft-handlers";
import { CONCIERGE_DEMAND_SELECT, CONCIERGE_PROVIDER_SELECT } from "@/lib/concierge/queries";
import { draftFieldsSchema, type DraftFields } from "@/lib/concierge/schemas";

/** India's bounding box (min lon, min lat, max lon, max lat), as in /api/places. */
const INDIA_BBOX = "68.1,6.5,97.5,35.7";

interface PhotonResponse {
  features?: Array<{
    geometry: { coordinates: [number, number] };
    properties: { name?: string; city?: string; state?: string; countrycode?: string };
  }>;
}

const geocodeCache = new Map<string, { at: number; point: GeoPoint | null }>();
const GEOCODE_TTL_MS = 24 * 60 * 60 * 1000;

/** Place name -> point, through Photon (OpenStreetMap), the same service /api/places uses. */
async function geocode(place: string, near?: GeoPoint | null): Promise<GeoPoint | null> {
  const key = place.trim().toLowerCase();
  const cached = geocodeCache.get(key);
  if (cached && Date.now() - cached.at < GEOCODE_TTL_MS) return cached.point;

  const bias = near ? `&lat=${near.lat.toFixed(2)}&lon=${near.lng.toFixed(2)}` : "";
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(place)}&limit=3&lang=en&bbox=${INDIA_BBOX}${bias}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "xivago-app/1.0 (place search)", Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as PhotonResponse;
    const f = data.features?.find((x) => x.properties.countrycode === "IN") ?? data.features?.[0];
    const point = f
      ? {
          lat: f.geometry.coordinates[1],
          lng: f.geometry.coordinates[0],
          label: [f.properties.name, f.properties.city && f.properties.city !== f.properties.name ? f.properties.city : f.properties.state]
            .filter(Boolean)
            .join(", "),
        }
      : null;
    geocodeCache.set(key, { at: Date.now(), point });
    return point;
  } catch {
    return null;
  }
}

type DraftRow = Prisma.ConciergeDraftGetPayload<object>;

function toStoredDraft(row: DraftRow): StoredDraft {
  return {
    id: row.id,
    userId: row.userId,
    conversationId: row.conversationId,
    postType: row.postType === "PROMOTE" ? "offer" : "request",
    // Stored by us, but parsed anyway so a bad row can't reach the validators as anything else.
    fields: draftFieldsSchema.parse(row.fields),
    status: row.status,
    demandId: row.demandId,
    confirmTokenHash: row.confirmTokenHash,
    confirmExpiresAt: row.confirmExpiresAt,
  };
}

function fieldsJson(fields: DraftFields): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(fields)) as Prisma.InputJsonValue;
}

export const prismaConciergeData: ConciergeData = {
  hiddenStatuses: HIDDEN_FROM_FEED,

  findPosts(where, take) {
    return prisma.demand.findMany({ where, select: CONCIERGE_DEMAND_SELECT, orderBy: { createdAt: "desc" }, take });
  },

  findPost(id) {
    return prisma.demand.findUnique({ where: { id }, select: CONCIERGE_DEMAND_SELECT });
  },

  findProviders(where, take) {
    return prisma.user.findMany({ where, select: CONCIERGE_PROVIDER_SELECT, orderBy: { updatedAt: "desc" }, take });
  },

  findProvider(id) {
    return prisma.user.findUnique({ where: { id }, select: { ...CONCIERGE_PROVIDER_SELECT, isBanned: true } });
  },

  async getMyContext(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        location: true,
        interestCategoryIds: true,
        categorySubIds: true,
        creditBalance: true,
        transactionPin: { select: { id: true } },
        demands: {
          where: { status: "OPEN", timelineEnd: { gt: new Date() } },
          select: { id: true, postType: true, summary: true, maxSlots: true, _count: { select: { bids: true } } },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });
    if (!user) return null;
    return {
      name: user.name,
      location: user.location,
      interestCategoryIds: user.interestCategoryIds,
      categorySubIds: user.categorySubIds,
      creditBalance: user.creditBalance,
      hasTpin: Boolean(user.transactionPin),
      openPosts: user.demands.map((d) => ({
        id: d.id,
        postType: d.postType,
        summary: d.summary,
        maxSlots: d.maxSlots,
        bidCount: d._count.bids,
      })),
    };
  },

  geocode,

  async createDraft({ userId, conversationId, postType, fields }) {
    const row = await prisma.conciergeDraft.create({
      data: {
        userId,
        conversationId,
        postType: postType === "offer" ? "PROMOTE" : "REQUIREMENT",
        fields: fieldsJson(fields),
      },
    });
    return toStoredDraft(row);
  },

  async getDraft(id, userId) {
    const row = await prisma.conciergeDraft.findFirst({ where: { id, userId } });
    return row ? toStoredDraft(row) : null;
  },

  async updateDraftFields(id, userId, fields) {
    // Editing a draft drops any confirm token issued for the old content.
    const res = await prisma.conciergeDraft.updateMany({
      where: { id, userId, status: { in: ["DRAFT", "CONFIRMED"] } },
      data: { fields: fieldsJson(fields), status: "DRAFT", confirmTokenHash: null, confirmExpiresAt: null },
    });
    if (res.count === 0) return null;
    const row = await prisma.conciergeDraft.findFirst({ where: { id, userId } });
    return row ? toStoredDraft(row) : null;
  },
};

/** Draft status changes for the confirm / publish routes. Every write is conditional, so races resolve in the DB. */
export const prismaDraftState: DraftStateStore = {
  async setConfirmToken(id, userId, tokenHash, expiresAt) {
    const res = await prisma.conciergeDraft.updateMany({
      where: { id, userId, status: { in: ["DRAFT", "CONFIRMED"] } },
      data: { status: "CONFIRMED", confirmTokenHash: tokenHash, confirmExpiresAt: expiresAt },
    });
    return res.count === 1;
  },
  async claimForPublish(id, userId, tokenHash) {
    const res = await prisma.conciergeDraft.updateMany({
      where: { id, userId, status: "CONFIRMED", confirmTokenHash: tokenHash },
      data: { status: "PUBLISHING" },
    });
    return res.count === 1;
  },
  async releaseClaim(id, userId) {
    await prisma.conciergeDraft.updateMany({ where: { id, userId, status: "PUBLISHING" }, data: { status: "CONFIRMED" } });
  },
  async markPublished(id, userId, demandId) {
    await prisma.conciergeDraft.updateMany({
      where: { id, userId, status: "PUBLISHING" },
      data: { status: "PUBLISHED", demandId, confirmTokenHash: null, confirmExpiresAt: null },
    });
  },
  async markDiscarded(id, userId) {
    const res = await prisma.conciergeDraft.updateMany({
      where: { id, userId, status: { in: ["DRAFT", "CONFIRMED"] } },
      data: { status: "DISCARDED", confirmTokenHash: null, confirmExpiresAt: null },
    });
    return res.count === 1;
  },
};
