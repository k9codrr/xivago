import { z } from "zod";
import { COMPLETION_CODES } from "@/lib/completion-timeline";
import { PRICE_UNITS } from "@/lib/price-units";
import { MAX_TIMELINE_DAYS } from "@/lib/validation/demand";
import { CHAT_MODES } from "@/lib/concierge/modes";

/**
 * Every shape the concierge passes around: tool inputs (what the model may
 * send), tool outputs (what it gets back) and the UI parts the chat renders.
 * Pure: safe for client components and tests.
 */

const id = z.string().trim().min(1).max(40);
const shortText = (max: number) => z.string().trim().min(1).max(max);

// ── Location ─────────────────────────────────────────────────────────────────

export const nearSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("online") }),
  z.object({ kind: z.literal("my_location"), radiusKm: z.number().min(1).max(500).default(25) }),
  z.object({ kind: z.literal("place"), place: shortText(80), radiusKm: z.number().min(1).max(500).default(25) }),
]);
export type NearInput = z.infer<typeof nearSchema>;

// ── Tool inputs ──────────────────────────────────────────────────────────────

export const listCategoriesInput = z.object({
  query: shortText(80).optional().describe("Words to look for in category, niche and provider-type names. English works best."),
  categoryId: id.optional().describe("A main category id, to list its niches."),
});

export const searchPostsInput = z.object({
  type: z
    .enum(["request", "offer", "any"])
    .describe("request = someone needs work done (for people looking for work); offer = a provider's service (for people looking for someone)."),
  query: shortText(120).optional().describe("A few English keywords, e.g. 'gst filing' or 'home tutor maths'."),
  categoryId: id.optional().describe("Main category id from list_categories_and_niches."),
  subCategoryId: id.optional().describe("Niche (sub-category) id, e.g. '1.2'."),
  providerTypeId: id.optional().describe("Provider type id, e.g. '1.2.3'."),
  budgetMin: z.number().int().nonnegative().optional().describe("Rupees."),
  budgetMax: z.number().int().nonnegative().optional().describe("Rupees."),
  near: nearSchema.optional(),
  sort: z.enum(["best", "newest", "nearest", "budget_low"]).default("best"),
  limit: z.number().int().min(1).max(10).default(5),
});
export type SearchPostsInput = z.infer<typeof searchPostsInput>;

export const searchProvidersInput = z.object({
  query: shortText(120).optional().describe("A few English keywords for the service, e.g. 'chartered accountant'."),
  subCategoryId: id.optional(),
  providerTypeId: id.optional(),
  near: nearSchema.optional(),
  verifiedOnly: z.boolean().default(false),
  limit: z.number().int().min(1).max(10).default(5),
});
export type SearchProvidersInput = z.infer<typeof searchProvidersInput>;

export const getPostInput = z.object({ id });
export const getProfileInput = z.object({ id });
export const getMyContextInput = z.object({});

export const draftLocationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("online") }),
  z.object({ kind: z.literal("my_location") }),
  z.object({ kind: z.literal("place"), place: shortText(80) }),
  z.object({ kind: z.literal("all_india") }),
]);

/** What the model fills in. Every field is optional so a partial draft can be saved and the gaps reported. */
export const draftPostInput = z.object({
  draftId: id.optional().describe("Pass the id from an earlier draft_post result to update that draft instead of starting a new one."),
  postType: z.enum(["request", "offer"]),
  headline: z.string().trim().max(60).optional().describe("Short headline, 60 characters or fewer. Becomes the first sentence of the post."),
  details: z.string().trim().max(440).optional().describe("The rest of the description. Headline + details must stay within 60 words."),
  budget: z.number().int().positive().optional().describe("Rupees. Requests: what they will pay. Offers: their price."),
  priceUnit: z.enum(PRICE_UNITS).optional().describe("Offers only: how the price is charged."),
  categorySubId: id.optional().describe("Niche (sub-category) id from list_categories_and_niches."),
  categoryProviderId: id.optional().describe("Optional provider type id inside that niche."),
  customProviderName: z.string().trim().max(40).optional(),
  tags: z.array(z.string().trim().max(30)).max(5).optional(),
  location: draftLocationSchema.optional().describe("Requests: where the work is (or online). Offers: where the service is available."),
  serviceRadiusKm: z.number().int().min(1).max(500).optional().describe("Offers near a place: how far they travel."),
  connectWithinDays: z.number().int().min(1).max(MAX_TIMELINE_DAYS).optional().describe("Requests only: days people have to respond (1-7)."),
  completionTimeline: z.enum(COMPLETION_CODES).optional().describe("Requests only: when the work should be done."),
  completionDate: z.string().trim().max(30).optional().describe("Requests with completionTimeline DATE: ISO date."),
  maxSlots: z.number().int().min(3).max(100).optional().describe("Requests only: number of response spots, 3-100 (default 3)."),
});
export type DraftPostInput = z.infer<typeof draftPostInput>;

// ── Stored draft ─────────────────────────────────────────────────────────────

/** A draft as saved: model input with the location resolved to coordinates. */
export const draftFieldsSchema = draftPostInput.omit({ draftId: true, location: true }).extend({
  locationKind: z.enum(["online", "my_location", "place", "all_india"]).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  locationName: z.string().max(200).optional(),
});
export type DraftFields = z.infer<typeof draftFieldsSchema>;

/** Edits from the draft card. Same fields, all optional, plus a location typed by the user. */
export const draftPatchSchema = draftPostInput.omit({ draftId: true, postType: true }).partial();
export type DraftPatch = z.infer<typeof draftPatchSchema>;

// ── Tool outputs ─────────────────────────────────────────────────────────────

export const postCardSchema = z.object({
  id: z.string(),
  type: z.enum(["request", "offer"]),
  summary: z.string(),
  niche: z.string().nullable(),
  budget: z.number().nullable(),
  budgetLabel: z.string().nullable(),
  location: z.string().nullable(),
  online: z.boolean(),
  distanceKm: z.number().nullable(),
  spotsLeft: z.number().nullable(),
  postedBy: z.string().nullable().describe("Null when the poster is hidden (shown only after taking a response spot)."),
  verified: z.boolean(),
  createdAt: z.string(),
  reasons: z.array(z.string()),
  isOwn: z.boolean(),
});
export type PostCard = z.infer<typeof postCardSchema>;

export const providerCardSchema = z.object({
  id: z.string(),
  name: z.string(),
  username: z.string().nullable(),
  headline: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  location: z.string().nullable(),
  offers: z.array(z.string()),
  verified: z.boolean(),
  tier: z.string().nullable(),
  rating: z.number().nullable(),
  ratingCount: z.number(),
  distanceKm: z.number().nullable(),
  reasons: z.array(z.string()),
});
export type ProviderCard = z.infer<typeof providerCardSchema>;

export const draftIssueSchema = z.object({ field: z.string(), message: z.string() });

export const draftViewSchema = z.object({
  draftId: z.string(),
  status: z.enum(["DRAFT", "CONFIRMED", "PUBLISHED", "DISCARDED"]),
  postType: z.enum(["request", "offer"]),
  fields: draftFieldsSchema,
  summary: z.string(),
  categoryLabel: z.string().nullable(),
  locationLabel: z.string().nullable(),
  completionLabel: z.string().nullable(),
  missing: z.array(draftIssueSchema),
  invalid: z.array(draftIssueSchema),
  ready: z.boolean(),
  creditCost: z.number(),
  allowedPriceUnits: z.array(z.string()),
  allowedCompletion: z.array(z.string()),
  demandId: z.string().nullable(),
});
export type DraftView = z.infer<typeof draftViewSchema>;

// ── UI parts (stored on assistant messages, streamed to the client) ──────────

export const uiPartSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("posts"), items: z.array(postCardSchema) }),
  z.object({ type: z.literal("providers"), items: z.array(providerCardSchema) }),
  z.object({ type: z.literal("draft"), draft: draftViewSchema }),
  z.object({ type: z.literal("error"), message: z.string(), retryable: z.boolean() }),
]);
export type UiPart = z.infer<typeof uiPartSchema>;

/** Server-sent events from POST /api/concierge/chat. */
export type ChatStreamEvent =
  | { type: "start"; conversationId: string }
  | { type: "text-delta"; text: string }
  | { type: "tool"; name: string }
  | { type: "part"; part: UiPart }
  | { type: "done"; messageId: string }
  | { type: "error"; message: string; retryable: boolean };

// ── Chat request ─────────────────────────────────────────────────────────────

export const chatRequestSchema = z.object({
  conversationId: id.optional(),
  message: z.string().trim().min(1).max(2000),
  /** Find help / find work / post a request / post an offer, when the user picked one. */
  mode: z.enum(CHAT_MODES).optional(),
  location: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      label: z.string().trim().max(120).optional(),
    })
    .optional(),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;
