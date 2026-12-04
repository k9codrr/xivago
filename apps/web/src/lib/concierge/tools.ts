import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { CATEGORIES_DATA, getParentCategoryById, getProviderById, getSubCategoryById } from "@/lib/categories";
import { matchTaxonomy, subIdsInText } from "@/lib/category-tags.server";
import { completionLabel } from "@/lib/completion-timeline";
import { maskDemandAuthor } from "@/lib/demand-privacy";
import { getBoundingBox, haversineKm } from "@/lib/geo";
import { withPriceUnit } from "@/lib/price-units";
import { parseProfilePrivacy } from "@/lib/profile-privacy";
import { LOCATION_FREE_AREA_TYPES, serviceAreaLabel } from "@/lib/service-area";
import { DEMAND_POST_CREDIT_COST } from "@/lib/slot-pricing";
import { tierFor } from "@/lib/trust-labels";
import type { ConciergeData, GeoPoint } from "@/lib/concierge/data";
import { buildDraftView } from "@/lib/concierge/draft";
import {
  buildPostSearchWhere,
  buildProviderSearchWhere,
  type ConciergeDemandRow,
  type ConciergeProviderRow,
} from "@/lib/concierge/queries";
import { countHits, formatRupees, queryTerms, rankResult } from "@/lib/concierge/ranking";
import {
  draftFieldsSchema,
  draftPostInput,
  draftViewSchema,
  getMyContextInput,
  getPostInput,
  getProfileInput,
  listCategoriesInput,
  postCardSchema,
  providerCardSchema,
  searchPostsInput,
  searchProvidersInput,
  type DraftFields,
  type NearInput,
  type PostCard,
  type ProviderCard,
  type UiPart,
} from "@/lib/concierge/schemas";

/**
 * The concierge's tools. All of them read, except draft_post, which saves a
 * ConciergeDraft (never a post). There is deliberately no tool that creates,
 * edits or deletes posts, takes a response spot, saves a bookmark, sends a
 * message or spends credits: those happen only through UI buttons.
 *
 * Every tool gets its user from `ToolContext`, built from the session by the
 * chat route. The model can't name a user id.
 */

export interface ToolContext {
  userId: string;
  isAdmin: boolean;
  /** Approximate (rounded) location the client sent, if any. */
  location: GeoPoint | null;
  now: Date;
  conversationId: string | null;
}

export type ToolOutcome =
  | { ok: true; output: unknown; ui: UiPart | null; resultCount: number | null }
  | { ok: false; error: string };

export interface RegisteredTool {
  name: string;
  description: string;
  inputJsonSchema: Record<string, unknown>;
  execute(rawInput: unknown, ctx: ToolContext, data: ConciergeData): Promise<ToolOutcome>;
}

class ToolInputError extends Error {}

const SEARCH_POOL = 40;
const SUMMARY_MAX = 280;

function defineTool<I extends z.ZodTypeAny, O extends z.ZodTypeAny>(def: {
  name: string;
  description: string;
  input: I;
  output: O;
  run: (input: z.output<I>, ctx: ToolContext, data: ConciergeData) => Promise<z.input<O>>;
  toUi?: (output: z.output<O>) => UiPart | null;
  count?: (output: z.output<O>) => number | null;
}): RegisteredTool {
  const json = zodToJsonSchema(def.input, { $refStrategy: "none", target: "jsonSchema7" }) as Record<string, unknown>;
  delete json.$schema;
  return {
    name: def.name,
    description: def.description,
    inputJsonSchema: json,
    async execute(rawInput, ctx, data) {
      const parsed = def.input.safeParse(rawInput ?? {});
      if (!parsed.success) {
        const msg = parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
        return { ok: false, error: `Invalid input. ${msg}` };
      }
      let raw: z.input<O>;
      try {
        raw = await def.run(parsed.data, ctx, data);
      } catch (err) {
        if (err instanceof ToolInputError) return { ok: false, error: err.message };
        throw err;
      }
      const out = def.output.safeParse(raw);
      if (!out.success) throw new Error(`${def.name}: output failed validation`);
      return {
        ok: true,
        output: out.data,
        ui: def.toUi?.(out.data) ?? null,
        resultCount: def.count?.(out.data) ?? null,
      };
    },
  };
}

// ── Helpers ─────────────────────────────────────────────────────────────────

const roundKm = (km: number) => Math.round(km * 2) / 2;

interface ResolvedNear {
  point: GeoPoint | null;
  radiusKm: number;
  online: boolean;
  placeName: string | null;
  note: string | null;
}

async function resolveNear(near: NearInput | undefined, ctx: ToolContext, data: ConciergeData): Promise<ResolvedNear> {
  if (!near) return { point: null, radiusKm: 25, online: false, placeName: null, note: null };
  if (near.kind === "online") return { point: null, radiusKm: 0, online: true, placeName: null, note: null };
  if (near.kind === "my_location") {
    return ctx.location
      ? { point: ctx.location, radiusKm: near.radiusKm, online: false, placeName: ctx.location.label ?? null, note: null }
      : {
          point: null,
          radiusKm: near.radiusKm,
          online: false,
          placeName: null,
          note: "The user's location isn't known. Searched everywhere; ask which city or area if it matters.",
        };
  }
  const point = await data.geocode(near.place, ctx.location);
  return point
    ? { point, radiusKm: near.radiusKm, online: false, placeName: near.place, note: null }
    : {
        point: null,
        radiusKm: near.radiusKm,
        online: false,
        placeName: near.place,
        note: `Couldn't find "${near.place}" on the map. Searched everywhere instead.`,
      };
}

function taxonomyFor(query: string | undefined) {
  if (!query) return { subIds: [] as string[], providerIds: [] as string[], problemIds: [] as string[] };
  const m = matchTaxonomy(query);
  const fromText = subIdsInText(query);
  return {
    subIds: Array.from(new Set([...m.subIds, ...fromText])),
    providerIds: m.providerIds,
    problemIds: m.problemIds,
  };
}

function isLocationFree(row: { serviceAreaType: string | null }) {
  return Boolean(row.serviceAreaType && (LOCATION_FREE_AREA_TYPES as string[]).includes(row.serviceAreaType));
}

function nicheLabelOf(row: ConciergeDemandRow): string | null {
  const provider = row.categoryProviderId ? getProviderById(row.categoryProviderId)?.provider.name : undefined;
  return provider ?? row.customProviderName ?? row.subCategoryName ?? row.categoryName ?? null;
}

interface PostRankingInput {
  terms: string[];
  match: { subIds: string[]; providerIds: string[] };
  categoryId?: string;
  subCategoryId?: string;
  providerTypeId?: string;
  budgetMin?: number;
  budgetMax?: number;
  near: ResolvedNear;
}

/** Card for one post, masked exactly like the feed, with its rank and reasons. */
function postCard(row: ConciergeDemandRow, ctx: ToolContext, r: PostRankingInput): { card: PostCard; score: number } {
  const viewer = { id: ctx.userId, isAdmin: ctx.isAdmin };
  const masked = maskDemandAuthor(row, viewer);
  const isOffer = row.postType === "PROMOTE";
  const online = isLocationFree(row) || row.serviceOnline;
  const price = row.budgetMax ?? row.budgetMin ?? null;
  const spotsLeft = Math.max(0, row.maxSlots - row.bids.length);

  const distanceKm =
    r.near.point && row.lat != null && row.lng != null
      ? roundKm(haversineKm(r.near.point.lat, r.near.point.lng, row.lat, row.lng))
      : null;

  const nicheLevel: 0 | 1 | 2 | 3 =
    row.categoryProviderId && (row.categoryProviderId === r.providerTypeId || r.match.providerIds.includes(row.categoryProviderId))
      ? 3
      : row.categorySubId && (row.categorySubId === r.subCategoryId || r.match.subIds.includes(row.categorySubId))
        ? 2
        : row.categoryParentId && row.categoryParentId === r.categoryId
          ? 1
          : 0;

  const niche = nicheLabelOf(row);
  const ranked = rankResult({
    nicheLevel,
    nicheLabel: niche,
    textHits: countHits(r.terms, [row.summary, row.tags.join(" "), row.customProviderName ?? "", niche ?? ""].join(" ")),
    textTerms: r.terms.length,
    distanceKm,
    online,
    wantsOnline: r.near.online,
    radiusKm: r.near.radiusKm,
    spotsLeft,
    price,
    budgetMin: r.budgetMin,
    budgetMax: r.budgetMax,
    ageHours: (ctx.now.getTime() - row.createdAt.getTime()) / 3_600_000,
    verified: !masked.authorHidden && row.author.isVerified,
    verb: isOffer ? "offers" : "needs",
  });

  const summary = row.summary.length > SUMMARY_MAX ? `${row.summary.slice(0, SUMMARY_MAX - 1)}…` : row.summary;
  return {
    score: ranked.score,
    card: {
      id: row.id,
      type: isOffer ? "offer" : "request",
      summary,
      niche,
      budget: price,
      budgetLabel: price != null ? withPriceUnit(formatRupees(price), row.priceUnit) : null,
      location: serviceAreaLabel(row) ?? row.locationName ?? masked.author.location ?? null,
      online,
      distanceKm,
      spotsLeft,
      postedBy: masked.authorHidden ? null : row.author.name,
      verified: !masked.authorHidden && row.author.isVerified,
      createdAt: row.createdAt.toISOString(),
      reasons: ranked.reasons,
      isOwn: row.authorId === ctx.userId,
    },
  };
}

function providerOffers(row: ConciergeProviderRow, match: { subIds: string[]; providerIds: string[] }, filter: { subCategoryId?: string; providerTypeId?: string }) {
  const wantedProviders = new Set([...match.providerIds, ...(filter.providerTypeId ? [filter.providerTypeId] : [])]);
  const wantedSubs = new Set([...match.subIds, ...(filter.subCategoryId ? [filter.subCategoryId] : [])]);
  const providerHit = row.categoryProviderIds.find((id) => wantedProviders.has(id));
  const subHit = row.categorySubIds.find((id) => wantedSubs.has(id));
  const names = [
    ...row.categoryProviderIds.map((id) => getProviderById(id)?.provider.name),
    ...row.categorySubIds.map((id) => getSubCategoryById(id)?.sub.name),
    ...row.services,
  ].filter((n): n is string => Boolean(n));
  const first = (providerHit && getProviderById(providerHit)?.provider.name) || (subHit && getSubCategoryById(subHit)?.sub.name) || null;
  const offers = Array.from(new Set([...(first ? [first] : []), ...names])).slice(0, 3);
  return { offers, nicheLevel: (providerHit ? 3 : subHit ? 2 : 0) as 0 | 2 | 3, label: first };
}

function providerCard(
  row: ConciergeProviderRow,
  ctx: ToolContext,
  r: { terms: string[]; match: { subIds: string[]; providerIds: string[] }; subCategoryId?: string; providerTypeId?: string; near: ResolvedNear },
): { card: ProviderCard; score: number; farAway: boolean } {
  const { offers, nicheLevel, label } = providerOffers(row, r.match, r);
  const liveOffers = row.demands.filter((d) => d.timelineEnd > ctx.now);
  const online = liveOffers.some((d) => isLocationFree(d) || d.serviceOnline);

  let distanceKm: number | null = null;
  if (r.near.point) {
    for (const d of liveOffers) {
      if (d.lat == null || d.lng == null) continue;
      const km = roundKm(haversineKm(r.near.point.lat, r.near.point.lng, d.lat, d.lng));
      if (distanceKm == null || km < distanceKm) distanceKm = km;
    }
  }
  const placeMatch =
    distanceKm == null && r.near.placeName && row.location?.toLowerCase().includes(r.near.placeName.toLowerCase())
      ? r.near.placeName
      : null;

  const rating = row.roleStats[0]?.avgRating ?? null;
  const ranked = rankResult({
    nicheLevel,
    nicheLabel: label,
    textHits: countHits(r.terms, [row.name, row.companyName ?? "", row.headline ?? "", row.services.join(" "), offers.join(" ")].join(" ")),
    textTerms: r.terms.length,
    distanceKm,
    placeMatchLabel: placeMatch,
    online,
    wantsOnline: r.near.online,
    radiusKm: r.near.radiusKm,
    spotsLeft: null,
    price: null,
    ageHours: null,
    verified: row.isVerified,
    verb: "offers",
  });

  return {
    score: ranked.score,
    farAway: distanceKm != null && !online && distanceKm > r.near.radiusKm * 2,
    card: {
      id: row.id,
      name: row.companyName ?? row.name,
      username: row.username,
      headline: row.headline,
      avatarUrl: row.avatarUrl,
      location: row.location,
      offers,
      verified: row.isVerified,
      tier: tierFor(row.trust.map((t) => ({ role: "VENDOR" as const, tier: t.tier })), "VENDOR"),
      rating: rating != null ? Math.round(rating * 10) / 10 : null,
      ratingCount: row.roleStats[0]?.ratingCount ?? 0,
      distanceKm,
      reasons: ranked.reasons,
    },
  };
}

// ── Tools ───────────────────────────────────────────────────────────────────

const listCategoriesTool = defineTool({
  name: "list_categories_and_niches",
  description:
    "Look up xivago's categories, niches (sub-categories) and provider types with their ids. Call with no input for the main categories, with categoryId for its niches, or with query (English keywords) to find matching niches.",
  input: listCategoriesInput,
  output: z.object({
    items: z.array(
      z.object({
        categoryId: z.string(),
        category: z.string(),
        subCategoryId: z.string().nullable(),
        niche: z.string().nullable(),
        providerTypes: z.array(z.object({ id: z.string(), name: z.string() })),
      }),
    ),
  }),
  async run(input) {
    if (input.categoryId) {
      const parent = getParentCategoryById(input.categoryId);
      if (!parent) throw new ToolInputError("Unknown categoryId. Call with no input to list categories.");
      return {
        items: parent.subCategories.map((sub) => ({
          categoryId: parent.id,
          category: parent.name,
          subCategoryId: sub.id,
          niche: sub.name,
          providerTypes: sub.providers.slice(0, 6).map((p) => ({ id: p.id, name: p.name })),
        })),
      };
    }
    if (input.query) {
      const m = taxonomyFor(input.query);
      const providerSet = new Set(m.providerIds);
      const items = m.subIds.slice(0, 8).flatMap((subId) => {
        const hit = getSubCategoryById(subId);
        if (!hit) return [];
        const matched = hit.sub.providers.filter((p) => providerSet.has(p.id));
        const rest = hit.sub.providers.filter((p) => !providerSet.has(p.id));
        return [
          {
            categoryId: hit.parent.id,
            category: hit.parent.name,
            subCategoryId: hit.sub.id,
            niche: hit.sub.name,
            providerTypes: [...matched, ...rest].slice(0, 5).map((p) => ({ id: p.id, name: p.name })),
          },
        ];
      });
      return { items };
    }
    return {
      items: CATEGORIES_DATA.map((c) => ({ categoryId: c.id, category: c.name, subCategoryId: null, niche: null, providerTypes: [] })),
    };
  },
});

const searchPostsTool = defineTool({
  name: "search_posts",
  description:
    "Search open xivago posts. Use type 'offer' when the user is looking for someone to do something, 'request' when the user is looking for work. Results are ranked and each has short match reasons. Post authors stay hidden unless the user holds a response spot on that post.",
  input: searchPostsInput,
  output: z.object({ results: z.array(postCardSchema), note: z.string().nullable() }),
  async run(input, ctx, data) {
    const terms = queryTerms(input.query);
    const match = taxonomyFor(input.query);
    const near = await resolveNear(input.near, ctx, data);
    const bbox = near.point && !near.online ? getBoundingBox(near.point.lat, near.point.lng, near.radiusKm) : null;

    const rows = await data.findPosts(
      buildPostSearchWhere({
        type: input.type,
        terms,
        match,
        categoryId: input.categoryId,
        subCategoryId: input.subCategoryId,
        providerTypeId: input.providerTypeId,
        budgetMin: input.budgetMin,
        budgetMax: input.budgetMax,
        bbox,
        online: near.online,
        now: ctx.now,
        hiddenStatuses: data.hiddenStatuses,
        excludeAuthorId: ctx.userId,
      }),
      SEARCH_POOL,
    );

    const rankInput: PostRankingInput = { ...input, terms, match, near };
    const scored = rows
      // Exact radius check (the bounding box is a square); location-free offers always pass.
      .filter((row) => {
        if (!near.point || near.online || isLocationFree(row) || row.lat == null || row.lng == null) return true;
        return haversineKm(near.point.lat, near.point.lng, row.lat, row.lng) <= near.radiusKm;
      })
      .map((row) => postCard(row, ctx, rankInput))
      // A full request can't take more responses.
      .filter(({ card }) => card.type === "offer" || (card.spotsLeft ?? 0) > 0);

    const sorted = scored.sort((a, b) => {
      if (input.sort === "newest") return b.card.createdAt.localeCompare(a.card.createdAt);
      if (input.sort === "nearest") return (a.card.distanceKm ?? Infinity) - (b.card.distanceKm ?? Infinity);
      if (input.sort === "budget_low") return (a.card.budget ?? Infinity) - (b.card.budget ?? Infinity);
      return b.score - a.score;
    });

    return { results: sorted.slice(0, input.limit).map((s) => s.card), note: near.note };
  },
  toUi: (out) => (out.results.length ? { type: "posts", items: out.results } : null),
  count: (out) => out.results.length,
});

const searchProvidersTool = defineTool({
  name: "search_providers",
  description:
    "Search people on xivago who provide a service (public profiles only). Use when the user wants to find a professional. Returns ranked providers with match reasons, verification and ratings.",
  input: searchProvidersInput,
  output: z.object({ results: z.array(providerCardSchema), note: z.string().nullable() }),
  async run(input, ctx, data) {
    const terms = queryTerms(input.query);
    const match = taxonomyFor(input.query);
    const near = await resolveNear(input.near, ctx, data);

    const rows = await data.findProviders(
      buildProviderSearchWhere({
        terms,
        match,
        subCategoryId: input.subCategoryId,
        providerTypeId: input.providerTypeId,
        verifiedOnly: input.verifiedOnly,
        excludeUserId: ctx.userId,
      }),
      SEARCH_POOL,
    );

    const scored = rows
      .filter((row) => !parseProfilePrivacy(row.profilePrivacy).isPrivate)
      .map((row) => providerCard(row, ctx, { ...input, terms, match, near }))
      .filter((s) => !s.farAway)
      .sort((a, b) => b.score - a.score);

    return { results: scored.slice(0, input.limit).map((s) => s.card), note: near.note };
  },
  toUi: (out) => (out.results.length ? { type: "providers", items: out.results } : null),
  count: (out) => out.results.length,
});

const getPostTool = defineTool({
  name: "get_post",
  description: "Get one open post by id, with its full text, completion timeline and spots left.",
  input: getPostInput,
  output: z.object({
    post: postCardSchema
      .extend({ fullText: z.string(), tags: z.array(z.string()), completion: z.string().nullable(), respondBy: z.string() })
      .nullable(),
  }),
  async run(input, ctx, data) {
    const row = await data.findPost(input.id);
    const visible =
      row && (row.authorId === ctx.userId || (!data.hiddenStatuses.includes(row.status) && row.timelineEnd > ctx.now));
    if (!row || !visible) return { post: null };
    const { card } = postCard(row, ctx, { terms: [], match: { subIds: [], providerIds: [] }, near: { point: ctx.location, radiusKm: 25, online: false, placeName: null, note: null } });
    return {
      post: {
        ...card,
        fullText: row.summary,
        tags: row.tags,
        completion: completionLabel(row.completionTimeline, row.completionDate),
        respondBy: row.timelineEnd.toISOString(),
      },
    };
  },
  toUi: (out) => (out.post ? { type: "posts", items: [postCardSchema.parse(out.post)] } : null),
  count: (out) => (out.post ? 1 : 0),
});

const getProfileTool = defineTool({
  name: "get_user_public_profile",
  description: "Get a person's public xivago profile by user id. Private profiles return only their name and handle.",
  input: getProfileInput,
  output: z.object({
    profile: providerCardSchema.extend({ bio: z.string().nullable(), isPrivate: z.boolean() }).nullable(),
  }),
  async run(input, ctx, data) {
    const row = await data.findProvider(input.id);
    if (!row || row.isBanned) return { profile: null };
    const near: ResolvedNear = { point: ctx.location, radiusKm: 25, online: false, placeName: null, note: null };
    const { card } = providerCard(row, ctx, { terms: [], match: { subIds: [], providerIds: [] }, near });
    const isPrivate = row.id !== ctx.userId && !ctx.isAdmin && parseProfilePrivacy(row.profilePrivacy).isPrivate;
    if (isPrivate) {
      return {
        profile: {
          ...card,
          headline: null,
          location: null,
          offers: [],
          tier: null,
          rating: null,
          ratingCount: 0,
          distanceKm: null,
          reasons: [],
          bio: null,
          isPrivate: true,
        },
      };
    }
    return { profile: { ...card, bio: row.bio ? row.bio.slice(0, 300) : null, isPrivate: false } };
  },
  toUi: (out) => (out.profile && !out.profile.isPrivate ? { type: "providers", items: [providerCardSchema.parse(out.profile)] } : null),
  count: (out) => (out.profile ? 1 : 0),
});

const getMyContextTool = defineTool({
  name: "get_my_context",
  description:
    "Read the signed-in user's own context: approximate location, the niches they work in or are interested in, their open posts, credit balance and whether they can pay with credits. Read-only.",
  input: getMyContextInput,
  output: z.object({
    firstName: z.string(),
    location: z.string().nullable(),
    hasLocation: z.boolean(),
    interests: z.array(z.string()),
    providerNiches: z.array(z.object({ id: z.string(), name: z.string() })),
    openPosts: z.array(z.object({ id: z.string(), type: z.enum(["request", "offer"]), summary: z.string(), spotsLeft: z.number() })),
    creditBalance: z.number(),
    hasTpin: z.boolean(),
    postCost: z.number(),
  }),
  async run(_input, ctx, data) {
    const me = await data.getMyContext(ctx.userId);
    if (!me) throw new ToolInputError("Account not found.");
    return {
      firstName: me.name.split(" ")[0] ?? me.name,
      location: ctx.location?.label ?? me.location,
      hasLocation: ctx.location != null,
      interests: me.interestCategoryIds.map((id) => getParentCategoryById(id)?.name).filter((n): n is string => Boolean(n)),
      providerNiches: me.categorySubIds.flatMap((id) => {
        const hit = getSubCategoryById(id);
        return hit ? [{ id, name: hit.sub.name }] : [];
      }),
      openPosts: me.openPosts.slice(0, 5).map((p) => ({
        id: p.id,
        type: p.postType === "PROMOTE" ? ("offer" as const) : ("request" as const),
        summary: p.summary.slice(0, 120),
        spotsLeft: Math.max(0, p.maxSlots - p.bidCount),
      })),
      creditBalance: me.creditBalance,
      hasTpin: me.hasTpin,
      postCost: DEMAND_POST_CREDIT_COST,
    };
  },
});

const draftPostTool = defineTool({
  name: "draft_post",
  description:
    "Create or update a DRAFT request or offer and check it with xivago's post rules. Never publishes: the user reviews the draft card and taps Confirm themselves. Returns the draft, the fields still missing and any invalid ones. Call again with draftId to fill in more fields.",
  input: draftPostInput,
  output: draftViewSchema,
  async run(input, ctx, data) {
    const { draftId, location, ...rest } = input;
    const existing = draftId ? await data.getDraft(draftId, ctx.userId) : null;
    if (draftId && !existing) throw new ToolInputError("Draft not found. Start a new draft without draftId.");
    if (existing && existing.status !== "DRAFT") throw new ToolInputError("That draft was already confirmed or posted. Start a new one.");
    if (existing && existing.postType !== input.postType) {
      throw new ToolInputError(`That draft is a ${existing.postType}. Start a new draft for a ${input.postType}.`);
    }

    const defined = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as Partial<DraftFields>;
    const fields: DraftFields = draftFieldsSchema.parse({ ...(existing?.fields ?? {}), ...defined, postType: input.postType });

    if (location) {
      fields.locationKind = location.kind;
      delete fields.lat;
      delete fields.lng;
      delete fields.locationName;
      if (location.kind === "my_location" && ctx.location) {
        fields.lat = ctx.location.lat;
        fields.lng = ctx.location.lng;
        if (ctx.location.label) fields.locationName = ctx.location.label;
      } else if (location.kind === "place") {
        const point = await data.geocode(location.place, ctx.location);
        fields.locationName = point?.label ?? location.place;
        if (point) {
          fields.lat = point.lat;
          fields.lng = point.lng;
        }
      }
    }

    const saved = existing
      ? await data.updateDraftFields(existing.id, ctx.userId, fields)
      : await data.createDraft({ userId: ctx.userId, conversationId: ctx.conversationId, postType: input.postType, fields });
    if (!saved) throw new ToolInputError("Draft not found.");
    return buildDraftView(saved, ctx.now);
  },
  toUi: (out) => ({ type: "draft", draft: out }),
});

export const CONCIERGE_TOOLS: RegisteredTool[] = [
  getMyContextTool,
  listCategoriesTool,
  searchPostsTool,
  searchProvidersTool,
  getPostTool,
  getProfileTool,
  draftPostTool,
];

export const TOOL_NAMES = CONCIERGE_TOOLS.map((t) => t.name);

export function findTool(name: string): RegisteredTool | undefined {
  return CONCIERGE_TOOLS.find((t) => t.name === name);
}
