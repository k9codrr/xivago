import "server-only";
import { prisma, applyCreditDelta, InsufficientCreditsError } from "@/lib/db";
import { apiError } from "@/lib/api-response";
import { postLifetimeEnd, type DemandCreateInput } from "@/lib/validation/demand";
import { DEFAULT_SERVICE_RADIUS_KM } from "@/lib/service-area";
import { DEMAND_POST_CREDIT_COST, MAX_BID_SLOTS } from "@/lib/slot-pricing";
import { notifyFollowersOfDemand } from "@/lib/notifications";
import { checkDemandFields } from "@/lib/demand-fields";
import { authorizeCreditSpend, createInvoice } from "@/lib/credit-payment";
import { getBoostSettings } from "@/lib/boost";
import { boostEndsAt, boostLimits } from "@/lib/boost-shared";
import { isTextClean } from "@/lib/text-moderation";
import { maskContactDetails } from "@/lib/contact-mask";
import { hasPurposeConsent } from "@/lib/consent";

/** A post that was refused before anything was written. Maps 1:1 to the API error body. */
export class DemandCreateError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "DemandCreateError";
  }

  toResponse() {
    return apiError(this.status, this.code, this.message, this.details);
  }
}

/** Credits a new post costs: the posting fee plus any featured days. */
export async function demandCreditCost(data: Pick<DemandCreateInput, "isPriority" | "boostDays">) {
  const boostSettings = data.isPriority ? await getBoostSettings() : null;
  const boost = boostSettings ? boostLimits(boostSettings, "new") : null;
  const boostDays = boost ? data.boostDays ?? boost.minDays : 0;
  const boostCredits = boost ? boost.pricePerDay * boostDays : 0;
  return { boost, boostDays, boostCredits, total: DEMAND_POST_CREDIT_COST + boostCredits };
}

/**
 * Creates a post for `userId` from input already parsed by `demandCreateSchema`.
 * This is the whole of POST /api/demands after parsing, shared with the
 * concierge's publish route so both charge, check and write the same way.
 *
 * `auth` is the T-PIN payload ({ tpin, expectedCredits }); without a valid one
 * nothing is written. Throws DemandCreateError or CreditPaymentError.
 */
export async function createDemand(userId: string, data: DemandCreateInput, auth: unknown) {
  const fields = checkDemandFields(data);
  if (!fields.ok) throw new DemandCreateError(400, fields.code, fields.message);

  // Word filter before anything is posted (Apple 1.2, Google Play UGC policy).
  if (!isTextClean(data.summary)) {
    throw new DemandCreateError(422, "TEXT_MODERATION_FAILED", "Please remove offensive words from your post.");
  }
  // DPDP s.6 consents, asked once in the app before the first post of each kind.
  const purpose = data.postType === "REQUIREMENT" ? "REQUEST_SHARING" : "PROVIDER_DECLARATION";
  if (!(await hasPurposeConsent(userId, purpose))) {
    throw new DemandCreateError(
      428,
      "CONSENT_REQUIRED",
      purpose === "REQUEST_SHARING"
        ? "Please agree to how your details are shared with providers before posting a request."
        : "Please confirm the provider declaration before posting an offer.",
      { purpose },
    );
  }
  // Requests are anonymous: hide phone numbers and emails typed into the text.
  if (data.postType === "REQUIREMENT") data = { ...data, summary: maskContactDetails(data.summary).text };
  const { category, tags, customProviderName } = fields.value;

  // Role is optional (the role step is disabled in the post flow); validate it only when sent.
  if (data.postType === "REQUIREMENT" && data.requirementRoleId) {
    const role = await prisma.requirementRole.findFirst({
      where: { id: data.requirementRoleId, isActive: true },
      select: { id: true },
    });
    if (!role) throw new DemandCreateError(400, "INVALID_ROLE", "That role is no longer available. Please pick another.");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { creditBalance: true },
  });

  // Featured boost: pricePerDay x days, with days inside the admin's min..max.
  const { boost, boostDays, boostCredits, total: totalCreditsRequired } = await demandCreditCost(data);
  if (boost && (boostDays < boost.minDays || boostDays > boost.maxDays)) {
    throw new DemandCreateError(400, "INVALID_DAYS", `Featured boosts run from ${boost.minDays} to ${boost.maxDays} days.`);
  }
  const boostEnd = boost ? boostEndsAt(boostDays, null) : null;
  // Every paid post runs 7 days (a request can pick less), and always covers
  // every featured day it paid for: 3 featured days = featured 3, normal 4.
  const isOffer = data.postType === "PROMOTE";
  const timelineEnd = postLifetimeEnd({ requested: isOffer ? null : data.timelineEnd, boostEnd });
  const areaType = isOffer ? data.serviceAreaType ?? null : null;

  const currentBalance = dbUser?.creditBalance ?? 0;

  if (currentBalance < totalCreditsRequired) {
    throw new DemandCreateError(
      402,
      "INSUFFICIENT_CREDITS",
      `Posting a demand requires ${DEMAND_POST_CREDIT_COST} credits${
        boost ? ` (plus ${boostCredits} credits for ${boostDays} featured days)` : ""
      }. You have ${currentBalance} credits. Please top up your credits to post.`,
      { required: totalCreditsRequired, balance: currentBalance },
    );
  }

  await authorizeCreditSpend(userId, auth, totalCreditsRequired);

  try {
    const { demand, invoice } = await prisma.$transaction(async (tx) => {
      const created = await tx.demand.create({
        data: {
          authorId: userId,
          postType: data.postType,
          requirementRoleId: data.postType === "REQUIREMENT" ? data.requirementRoleId : null,
          summary: data.summary,
          budgetMin: data.budget ?? null,
          budgetMax: data.budget ?? null,
          timelineEnd,
          completionTimeline: isOffer ? null : data.completionTimeline ?? null,
          completionDate: !isOffer && data.completionTimeline === "DATE" ? data.completionDate ?? null : null,
          priceUnit: isOffer ? data.priceUnit ?? null : null,
          serviceAreaType: areaType,
          serviceAreas: areaType === "REGIONS" ? data.serviceAreas : undefined,
          serviceRadiusKm: areaType === "NEARBY" ? data.serviceRadiusKm ?? DEFAULT_SERVICE_RADIUS_KM : null,
          serviceOnline: areaType === "NEARBY" || areaType === "REGIONS" ? data.serviceOnline : areaType === "ONLINE",
          shareContact: data.shareContact,
          // Offers have no response-spot picker: anyone can connect, up to the max.
          maxSlots: isOffer ? MAX_BID_SLOTS : data.maxSlots ?? 3,
          isPriority: data.isPriority,
          priorityExpiresAt: boostEnd,
          ...category,
          ...(customProviderName ? { categoryProviderId: null, categoryProblemIds: [], customProviderName } : {}),
          tags,
          selectedTechInputs: data.selectedTechInputs ?? undefined,
          mediaUrls: data.mediaUrls ?? [],
          lat: data.lat ?? null,
          lng: data.lng ?? null,
          locationName: data.locationName || null,
        },
      });

      // Deduct 10 credits for posting demand
      await applyCreditDelta(tx, {
        userId,
        amount: -DEMAND_POST_CREDIT_COST,
        type: "BOOST",
        demandId: created.id,
        note: "post-demand-fee",
      });

      if (boost) {
        await applyCreditDelta(tx, {
          userId,
          amount: -boostCredits,
          type: "BOOST",
          demandId: created.id,
          note: `priority-boost-on-create-${boostDays}d`,
        });
      }

      const invoice = await createInvoice(tx, {
        userId,
        kind: "DEMAND_POST",
        title: created.summary,
        items: [
          { label: "Posting fee", credits: DEMAND_POST_CREDIT_COST },
          ...(boost
            ? [{ label: `Featured boost · ${boostDays} day${boostDays === 1 ? "" : "s"} × ${boost.pricePerDay}`, credits: boostCredits }]
            : []),
        ],
        demandId: created.id,
      });

      return { demand: created, invoice };
    });

    void notifyFollowersOfDemand(demand.id);

    const updatedUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { creditBalance: true },
    });

    return { demand, invoice, creditBalance: updatedUser?.creditBalance ?? 0 };
  } catch (err) {
    if (err instanceof InsufficientCreditsError) {
      throw new DemandCreateError(
        402,
        "INSUFFICIENT_CREDITS",
        `Insufficient credits: need ${totalCreditsRequired}, but balance is too low. Please top up your credits.`,
      );
    }
    throw err;
  }
}
