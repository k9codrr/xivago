import { test } from "node:test";
import assert from "node:assert/strict";
import { queryTerms, rankResult, type RankSignals } from "@/lib/concierge/ranking";
import { buildPostSearchWhere, buildProviderSearchWhere } from "@/lib/concierge/queries";
import { draftSummary, draftToDemandBody, evaluateDraft } from "@/lib/concierge/draft";
import { demandCreateSchema } from "@/lib/validation/demand";
import { NOW } from "@/lib/concierge/test-fakes";

const base: RankSignals = {
  nicheLevel: 0,
  textHits: 0,
  textTerms: 0,
  distanceKm: null,
  online: false,
  spotsLeft: null,
  price: null,
  ageHours: null,
  verified: false,
  verb: "offers",
};

test("ranking: niche > text > distance > spots > budget > recency > verified", () => {
  const ladder: RankSignals[] = [
    { ...base, nicheLevel: 3 },
    { ...base, nicheLevel: 2, textHits: 3, textTerms: 3, distanceKm: 0.5, spotsLeft: 5, verified: true },
    { ...base, nicheLevel: 2, textHits: 2, textTerms: 3, distanceKm: 0.5 },
    { ...base, nicheLevel: 2, textHits: 1, textTerms: 3, distanceKm: 1, spotsLeft: 5 },
    { ...base, nicheLevel: 2, textHits: 1, textTerms: 3, distanceKm: 30, spotsLeft: 5 },
    { ...base, nicheLevel: 2, textHits: 1, textTerms: 3, distanceKm: 30, spotsLeft: 1, price: 100, budgetMax: 500 },
    { ...base, nicheLevel: 2, textHits: 1, textTerms: 3, distanceKm: 30, spotsLeft: 1, ageHours: 2, verified: true },
    { ...base, nicheLevel: 2, textHits: 1, textTerms: 3, distanceKm: 30, spotsLeft: 1, verified: true },
  ];
  const scores = ladder.map((s) => rankResult(s).score);
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i - 1]! > scores[i]!, `rung ${i - 1} should beat rung ${i}`);
});

test("ranking: reasons are short, specific and capped at three", () => {
  const r = rankResult({
    ...base,
    nicheLevel: 2,
    nicheLabel: "GST filing",
    distanceKm: 2,
    spotsLeft: 3,
    price: 900,
    budgetMax: 1000,
    verified: true,
    ageHours: 1,
  });
  assert.deepEqual(r.reasons, ["offers GST filing", "2 km away", "3 spots open"]);
  const online = rankResult({ ...base, online: true, wantsOnline: true, verified: true });
  assert.deepEqual(online.reasons, ["works online", "ID verified"]);
  const budget = rankResult({ ...base, price: 900, budgetMax: 1000 });
  assert.deepEqual(budget.reasons, ["under your budget"]);
});

test("queryTerms: drops filler words in English and Hinglish", () => {
  assert.deepEqual(queryTerms("need a CA for GST with US clients"), ["ca", "gst", "us", "clients"]);
  assert.deepEqual(queryTerms("mujhe Noida mein home tutor chahiye"), ["noida", "home", "tutor"]);
  assert.deepEqual(queryTerms(""), []);
});

test("buildPostSearchWhere: mirrors the feed's rules", () => {
  const where = JSON.stringify(
    buildPostSearchWhere({
      type: "offer",
      terms: ["yoga"],
      match: { subIds: ["13.2"], providerIds: [] },
      budgetMax: 800,
      bbox: { minLat: 1, maxLat: 2, minLng: 3, maxLng: 4 },
      now: NOW,
      hiddenStatuses: ["EXPIRED", "FILLED", "CANCELLED"],
    }),
  );
  assert.match(where, /"timelineEnd":\{"gt":"2026-12-01T10:00:00.000Z"\}/);
  assert.match(where, /"postType":"PROMOTE"/);
  assert.match(where, /"summary":\{"contains":"yoga","mode":"insensitive"\}/);
  assert.match(where, /"categorySubId":\{"in":\["13.2"\]\}/);
  assert.match(where, /"budgetMin":\{"lte":800\}/);
  // Offers available all over India / online match any distance, as in the feed.
  assert.match(where, /"serviceAreaType":\{"in":\["ALL_INDIA","ONLINE"\]\}/);
});

test("buildProviderSearchWhere: never returns banned users or non-providers", () => {
  const where = JSON.stringify(
    buildProviderSearchWhere({ terms: ["ca"], match: { subIds: [], providerIds: [], problemIds: [] }, excludeUserId: "me" }),
  );
  assert.match(where, /"isBanned":false/);
  assert.match(where, /"categorySubIds":\{"isEmpty":false\}/);
});

test("draft: body matches what POST /api/demands accepts", () => {
  const body = draftToDemandBody(
    {
      postType: "request",
      headline: "Need a home tutor for class 8 maths",
      details: "Three evenings a week.",
      budget: 4000,
      categorySubId: "26.1",
      locationKind: "place",
      lat: 28.57,
      lng: 77.32,
      locationName: "Noida",
      connectWithinDays: 3,
      completionTimeline: "ONGOING",
    },
    "request",
    NOW,
  );
  assert.equal(body.summary, "Need a home tutor for class 8 maths. Three evenings a week.");
  assert.equal(body.maxSlots, 3);
  assert.equal(body.isPriority, false);
  const parsed = demandCreateSchema.safeParse({ ...body, timelineEnd: new Date(Date.now() + 3 * 86_400_000).toISOString() });
  assert.equal(parsed.success, true, parsed.success ? "" : JSON.stringify(parsed.error.issues));
});

test("draft: summary joins headline and details", () => {
  assert.equal(draftSummary({ headline: "Yoga classes!", details: "Mornings." }), "Yoga classes! Mornings.");
  assert.equal(draftSummary({ details: "Only details" }), "Only details");
});

test("draft: offensive text is caught", () => {
  const e = evaluateDraft({ postType: "offer", headline: "fuck this", budget: 10, categorySubId: "13.1", locationKind: "online" }, "offer", NOW);
  assert.ok(e.invalid.some((i) => i.field === "headline"));
  assert.equal(e.ready, false);
});
