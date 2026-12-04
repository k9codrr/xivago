import { demandCreateSchema, type DemandCreateInput } from "@/lib/validation/demand";
import { checkDemandFields } from "@/lib/demand-fields";
import { isTextClean } from "@/lib/text-moderation";
import { getProviderById, getSubCategoryById } from "@/lib/categories";
import { completionLabel, completionProfileFor } from "@/lib/completion-timeline";
import { priceUnitsFor } from "@/lib/price-units";
import { DEFAULT_SERVICE_RADIUS_KM } from "@/lib/service-area";
import { DEMAND_POST_CREDIT_COST } from "@/lib/slot-pricing";
import type { DraftFields, DraftView } from "@/lib/concierge/schemas";

/**
 * Turns a concierge draft into the exact body POST /api/demands accepts and
 * checks it with the same validators (demandCreateSchema + checkDemandFields),
 * so a draft the card calls "ready" is one the normal create flow would take.
 * Pure: no DB, no network.
 */

export const DEFAULT_REQUEST_SLOTS = 3;

export interface DraftIssue {
  field: string;
  message: string;
}

export interface DraftEvaluation {
  summary: string;
  missing: DraftIssue[];
  invalid: DraftIssue[];
  ready: boolean;
  /** Present only when ready. */
  body: DemandCreateInput | null;
}

/** Headline first, then the details. */
export function draftSummary(fields: Pick<DraftFields, "headline" | "details">): string {
  const headline = fields.headline?.trim() ?? "";
  const details = fields.details?.trim() ?? "";
  if (headline && details) return `${/[.!?]$/.test(headline) ? headline : `${headline}.`} ${details}`;
  return headline || details;
}

/** The POST /api/demands body for a draft (without the T-PIN `auth`). */
export function draftToDemandBody(fields: DraftFields, postType: "request" | "offer", now: Date): Record<string, unknown> {
  const isOffer = postType === "offer";
  const hasPoint = fields.lat != null && fields.lng != null;
  const body: Record<string, unknown> = {
    postType: isOffer ? "PROMOTE" : "REQUIREMENT",
    summary: draftSummary(fields),
    budget: fields.budget,
    categorySubId: fields.categorySubId,
    categoryProviderId: fields.categoryProviderId,
    customProviderName: fields.customProviderName,
    tags: fields.tags ?? [],
    isPriority: false,
    shareContact: false,
    lat: hasPoint ? fields.lat : null,
    lng: hasPoint ? fields.lng : null,
    locationName: fields.locationName ?? null,
  };

  if (isOffer) {
    body.priceUnit = fields.priceUnit;
    const kind = fields.locationKind;
    body.serviceAreaType =
      kind === "online" ? "ONLINE" : kind === "all_india" ? "ALL_INDIA" : kind ? "NEARBY" : undefined;
    if (body.serviceAreaType === "NEARBY") body.serviceRadiusKm = fields.serviceRadiusKm ?? DEFAULT_SERVICE_RADIUS_KM;
  } else {
    if (fields.connectWithinDays != null) {
      body.timelineEnd = new Date(now.getTime() + fields.connectWithinDays * 86_400_000).toISOString();
    }
    body.completionTimeline = fields.completionTimeline;
    if (fields.completionTimeline === "DATE") body.completionDate = fields.completionDate;
    body.maxSlots = fields.maxSlots ?? DEFAULT_REQUEST_SLOTS;
  }
  return body;
}

const ISSUE_FIELD: Record<string, string> = {
  summary: "headline",
  timelineEnd: "connectWithinDays",
  serviceAreas: "location",
  serviceAreaType: "location",
  lat: "location",
  lng: "location",
  locationName: "location",
};

function missingFields(fields: DraftFields, postType: "request" | "offer"): DraftIssue[] {
  const missing: DraftIssue[] = [];
  if (!draftSummary(fields)) missing.push({ field: "headline", message: "What should the post say?" });
  if (fields.budget == null) {
    missing.push({ field: "budget", message: postType === "offer" ? "What do you charge (₹)?" : "What's your budget (₹)?" });
  }
  if (!fields.categorySubId && !fields.customProviderName) missing.push({ field: "categorySubId", message: "Which niche fits?" });
  if (!fields.locationKind) {
    missing.push({
      field: "location",
      message:
        postType === "offer"
          ? "Where do you offer this: near you, a city, all over India, or online?"
          : "Where should the work happen, or is it online?",
    });
  }
  if (postType === "request") {
    if (fields.connectWithinDays == null) missing.push({ field: "connectWithinDays", message: "How many days should people have to respond (1-7)?" });
    if (!fields.completionTimeline) missing.push({ field: "completionTimeline", message: "When should the work be done?" });
  }
  return missing;
}

export function evaluateDraft(fields: DraftFields, postType: "request" | "offer", now: Date): DraftEvaluation {
  const summary = draftSummary(fields);
  const missing = missingFields(fields, postType);
  const missingSet = new Set(missing.map((m) => m.field));
  const invalid: DraftIssue[] = [];
  const add = (field: string, message: string) => {
    if (!missingSet.has(field) && !invalid.some((i) => i.field === field)) invalid.push({ field, message });
  };

  if (fields.locationKind && fields.locationKind !== "online" && fields.locationKind !== "all_india" && (fields.lat == null || fields.lng == null)) {
    add("location", "Couldn't find that place. Try a nearby city name.");
  }
  if (summary && !isTextClean(summary)) add("headline", "Please remove offensive words.");

  const parsed = demandCreateSchema.safeParse(draftToDemandBody(fields, postType, now));
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "headline");
      add(ISSUE_FIELD[key] ?? key, issue.message);
    }
  } else {
    const checked = checkDemandFields(parsed.data);
    if (!checked.ok) add(checked.field, checked.message);
  }

  const ready = missing.length === 0 && invalid.length === 0 && parsed.success;
  return { summary, missing, invalid, ready, body: ready && parsed.success ? parsed.data : null };
}

export function draftLabels(fields: DraftFields, postType: "request" | "offer") {
  const sub = fields.categorySubId ? getSubCategoryById(fields.categorySubId) : undefined;
  const provider = fields.categoryProviderId ? getProviderById(fields.categoryProviderId)?.provider : undefined;
  const categoryLabel = provider?.name ?? fields.customProviderName ?? sub?.sub.name ?? null;

  let locationLabel: string | null = null;
  if (fields.locationKind === "online") locationLabel = "Online";
  else if (fields.locationKind === "all_india") locationLabel = "All over India";
  else if (fields.locationKind) {
    const place = fields.locationName ?? "Your area";
    locationLabel =
      postType === "offer" ? `Within ${fields.serviceRadiusKm ?? DEFAULT_SERVICE_RADIUS_KM} km of ${place.split(",")[0]}` : place;
  }

  return {
    categoryLabel,
    locationLabel,
    completionLabel: completionLabel(fields.completionTimeline, fields.completionDate ?? null),
    allowedPriceUnits: postType === "offer" ? priceUnitsFor(fields.categorySubId, sub?.parent.id) : [],
    allowedCompletion: postType === "request" ? completionProfileFor(fields.categorySubId, sub?.parent.id).options : [],
  };
}

export function buildDraftView(
  draft: { id: string; status: string; postType: "request" | "offer"; fields: DraftFields; demandId: string | null },
  now: Date,
): DraftView {
  const evaluation = evaluateDraft(draft.fields, draft.postType, now);
  const status = (["DRAFT", "CONFIRMED", "PUBLISHED", "DISCARDED"] as const).find((s) => s === draft.status) ?? "DRAFT";
  return {
    draftId: draft.id,
    status,
    postType: draft.postType,
    fields: draft.fields,
    summary: evaluation.summary,
    ...draftLabels(draft.fields, draft.postType),
    missing: evaluation.missing,
    invalid: evaluation.invalid,
    ready: evaluation.ready,
    creditCost: DEMAND_POST_CREDIT_COST,
    demandId: draft.demandId,
  };
}
