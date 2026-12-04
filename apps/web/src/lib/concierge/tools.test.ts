import { test } from "node:test";
import assert from "node:assert/strict";
import { CONCIERGE_TOOLS, findTool, type ToolContext } from "@/lib/concierge/tools";
import { demandRow, fakeData, NOW, providerRow } from "@/lib/concierge/test-fakes";
import type { PostCard, ProviderCard, DraftView } from "@/lib/concierge/schemas";
import { getSubCategoryById } from "@/lib/categories";

const ctx: ToolContext = { userId: "me", isAdmin: false, location: { lat: 28.57, lng: 77.32, label: "Noida" }, now: NOW, conversationId: "c1" };

async function run(name: string, input: unknown, data: ReturnType<typeof fakeData>["data"], c: ToolContext = ctx) {
  const tool = findTool(name);
  assert.ok(tool, `tool ${name} exists`);
  return tool.execute(input, c, data);
}

function okOutput<T>(outcome: Awaited<ReturnType<typeof run>>): T {
  assert.equal(outcome.ok, true, outcome.ok ? "" : outcome.error);
  if (!outcome.ok) throw new Error("unreachable");
  return outcome.output as T;
}

const PRIVATE_KEYS = /"(phone|email|passwordHash|lat|lng|creditBalance)"/;

test("no tool can create posts, spend credits, take spots or message", () => {
  const names = CONCIERGE_TOOLS.map((t) => t.name);
  assert.deepEqual(names.sort(), [
    "draft_post",
    "get_my_context",
    "get_post",
    "get_user_public_profile",
    "list_categories_and_niches",
    "search_posts",
    "search_providers",
  ]);
  for (const t of CONCIERGE_TOOLS) assert.equal(JSON.stringify(t.inputJsonSchema).includes("userId"), false);
});

test("search_posts: rejects invalid input", async () => {
  const { data } = fakeData();
  const out = await run("search_posts", { type: "job", limit: 50 }, data);
  assert.equal(out.ok, false);
});

test("search_posts: hides the poster unless the viewer holds a spot, and never returns coordinates", async () => {
  const { data } = fakeData({
    posts: [
      demandRow({ id: "a" }),
      demandRow({ id: "b", bids: [{ bidder: { id: "me" } }] }),
    ],
  });
  const out = okOutput<{ results: PostCard[] }>(await run("search_posts", { type: "offer", query: "gst" }, data));
  const a = out.results.find((r) => r.id === "a");
  const b = out.results.find((r) => r.id === "b");
  assert.equal(a?.postedBy, null);
  assert.equal(a?.verified, false, "verification is part of the hidden identity");
  assert.equal(b?.postedBy, "Priya Sharma");
  assert.doesNotMatch(JSON.stringify(out), PRIVATE_KEYS);
  assert.doesNotMatch(JSON.stringify(a), /Priya|author1/);
});

test("search_posts: filters come from the session, not the model", async () => {
  const { data, calls } = fakeData({ posts: [] });
  await run("search_posts", { type: "request", query: "photographer", budgetMin: 5000, userId: "someone-else" }, data);
  const where = JSON.stringify(calls.findPosts[0]);
  assert.match(where, /"authorId":\{"not":"me"\}/);
  assert.match(where, /"postType":"REQUIREMENT"/);
  assert.match(where, /"notIn":\["EXPIRED","FILLED","CANCELLED"\]/);
  assert.match(where, /"budgetMax":\{"gte":5000\}/);
  assert.doesNotMatch(where, /someone-else/);
});

test("search_posts: full requests are dropped and spots are counted", async () => {
  const full = demandRow({ id: "full", postType: "REQUIREMENT", maxSlots: 3, bids: [1, 2, 3].map((i) => ({ bidder: { id: `x${i}` } })) });
  const open = demandRow({ id: "open", postType: "REQUIREMENT", maxSlots: 5, bids: [{ bidder: { id: "x" } }] });
  const { data } = fakeData({ posts: [full, open] });
  const out = okOutput<{ results: PostCard[] }>(await run("search_posts", { type: "request" }, data));
  assert.deepEqual(out.results.map((r) => r.id), ["open"]);
  assert.equal(out.results[0]?.spotsLeft, 4);
  assert.ok(out.results[0]?.reasons.includes("4 spots open"));
});

test("search_posts: place search geocodes, filters by exact radius and explains distance", async () => {
  const near = demandRow({ id: "near", lat: 26.92, lng: 75.79 });
  const far = demandRow({ id: "far", lat: 19.07, lng: 72.88 });
  const online = demandRow({ id: "online", lat: null, lng: null, serviceAreaType: "ONLINE" });
  const { data, calls } = fakeData({ posts: [near, far, online], places: { jaipur: { lat: 26.9124, lng: 75.7873, label: "Jaipur" } } });
  const out = okOutput<{ results: PostCard[] }>(
    await run("search_posts", { type: "offer", near: { kind: "place", place: "Jaipur", radiusKm: 25 } }, data),
  );
  assert.deepEqual(calls.geocode, ["Jaipur"]);
  assert.deepEqual(out.results.map((r) => r.id).sort(), ["near", "online"]);
  const n = out.results.find((r) => r.id === "near");
  assert.ok(n?.reasons.some((r) => /km away/.test(r)));
});

test("search_posts: unknown place falls back to everywhere with a note", async () => {
  const { data } = fakeData({ posts: [demandRow()] });
  const out = okOutput<{ results: PostCard[]; note: string | null }>(
    await run("search_posts", { type: "offer", near: { kind: "place", place: "Atlantis" } }, data),
  );
  assert.match(out.note ?? "", /Couldn't find "Atlantis"/);
  assert.equal(out.results.length, 1);
});

test("search_providers: skips private profiles and exposes only public fields", async () => {
  const { data, calls } = fakeData({
    providers: [
      providerRow({ id: "pub" }),
      providerRow({ id: "priv", profilePrivacy: { isPrivate: true } }),
    ],
  });
  const out = okOutput<{ results: ProviderCard[] }>(await run("search_providers", { query: "chartered accountant gst" }, data));
  assert.deepEqual(out.results.map((r) => r.id), ["pub"]);
  assert.equal(out.results[0]?.rating, 4.8);
  assert.doesNotMatch(JSON.stringify(out), PRIVATE_KEYS);
  const where = JSON.stringify(calls.findProviders[0]);
  assert.match(where, /"isBanned":false/);
  assert.match(where, /"id":\{"not":"me"\}/);
});

test("search_providers: verifiedOnly is applied in the query", async () => {
  const { data, calls } = fakeData({ providers: [] });
  await run("search_providers", { query: "yoga", verifiedOnly: true }, data);
  assert.match(JSON.stringify(calls.findProviders[0]), /"isVerified":true/);
});

test("get_post: expired or closed posts are hidden from everyone but the author", async () => {
  const expired = demandRow({ id: "old", timelineEnd: new Date(NOW.getTime() - 1000) });
  const filled = demandRow({ id: "filled", status: "FILLED" });
  const mine = demandRow({ id: "mine", status: "FILLED", authorId: "me", author: { id: "me", name: "Me", isVerified: false, location: null } });
  const { data } = fakeData({ posts: [expired, filled, mine] });
  assert.deepEqual(okOutput<{ post: unknown }>(await run("get_post", { id: "old" }, data)).post, null);
  assert.deepEqual(okOutput<{ post: unknown }>(await run("get_post", { id: "filled" }, data)).post, null);
  assert.notEqual(okOutput<{ post: unknown }>(await run("get_post", { id: "mine" }, data)).post, null);
});

test("get_user_public_profile: private profiles show only name and handle; banned users are not found", async () => {
  const { data } = fakeData({
    providers: [
      providerRow({ id: "priv", profilePrivacy: { isPrivate: true } }),
      { ...providerRow({ id: "banned" }), isBanned: true },
    ],
  });
  const priv = okOutput<{ profile: { isPrivate: boolean; bio: string | null; offers: string[]; location: string | null } }>(
    await run("get_user_public_profile", { id: "priv" }, data),
  );
  assert.equal(priv.profile.isPrivate, true);
  assert.equal(priv.profile.bio, null);
  assert.deepEqual(priv.profile.offers, []);
  assert.equal(priv.profile.location, null);
  assert.equal(okOutput<{ profile: unknown }>(await run("get_user_public_profile", { id: "banned" }, data)).profile, null);
});

test("get_my_context: read-only summary with approximate location", async () => {
  const { data, calls } = fakeData({
    me: { categorySubIds: ["1.2"], openPosts: [{ id: "x", postType: "REQUIREMENT", summary: "Need a CA", maxSlots: 3, bidCount: 1 }] },
  });
  const out = okOutput<{ location: string; providerNiches: { name: string }[]; openPosts: { spotsLeft: number }[]; postCost: number }>(
    await run("get_my_context", {}, data),
  );
  assert.equal(out.location, "Noida");
  assert.equal(out.providerNiches[0]?.name, getSubCategoryById("1.2")?.sub.name);
  assert.equal(out.openPosts[0]?.spotsLeft, 2);
  assert.equal(out.postCost, 10);
  assert.doesNotMatch(JSON.stringify(out), /"lat"|"lng"/);
  assert.equal(calls.createDraft, 0);
});

test("draft_post: an empty request lists what's missing and only saves a draft", async () => {
  const { data, calls } = fakeData();
  const out = okOutput<DraftView>(await run("draft_post", { postType: "request" }, data));
  assert.equal(out.ready, false);
  assert.deepEqual(
    out.missing.map((m) => m.field).sort(),
    ["budget", "categorySubId", "completionTimeline", "connectWithinDays", "headline", "location"],
  );
  assert.equal(calls.createDraft, 1);
  assert.equal(out.creditCost, 10);
});

test("draft_post: a complete offer is ready; filling in later updates the same draft", async () => {
  const { data, calls, drafts } = fakeData({ places: { noida: { lat: 28.5355, lng: 77.391, label: "Noida, Uttar Pradesh" } } });
  const first = okOutput<DraftView>(
    await run("draft_post", { postType: "offer", headline: "Morning yoga classes for beginners", categorySubId: "13.1" }, data),
  );
  assert.equal(first.ready, false);
  const second = okOutput<DraftView>(
    await run(
      "draft_post",
      { draftId: first.draftId, postType: "offer", budget: 500, location: { kind: "place", place: "Noida" } },
      data,
    ),
  );
  assert.equal(second.draftId, first.draftId);
  assert.deepEqual(second.missing, []);
  assert.deepEqual(second.invalid, []);
  assert.equal(second.ready, true);
  assert.equal(second.locationLabel, "Within 25 km of Noida");
  assert.equal(calls.createDraft, 1);
  assert.equal(calls.updateDraft, 1);
  assert.equal(drafts.get(first.draftId)?.fields.lat, 28.5355);
});

test("draft_post: the post validator's rules apply (60-word limit, category tree)", async () => {
  const { data } = fakeData();
  const long = Array.from({ length: 70 }, (_, i) => `w${i}`).join(" ");
  const out = okOutput<DraftView>(
    await run(
      "draft_post",
      { postType: "offer", headline: "Yoga", details: long, budget: 500, categorySubId: "13.1", categoryProviderId: "1.1.1", location: { kind: "online" } },
      data,
    ),
  );
  assert.equal(out.ready, false);
  assert.ok(out.invalid.some((i) => i.field === "headline" && /60 words/.test(i.message)));
});

test("draft_post: another user's draft can't be updated", async () => {
  const { data } = fakeData({
    drafts: [
      {
        id: "theirs",
        userId: "other",
        conversationId: null,
        postType: "offer",
        fields: { postType: "offer" },
        status: "DRAFT",
        demandId: null,
        confirmTokenHash: null,
        confirmExpiresAt: null,
      },
    ],
  });
  const out = await run("draft_post", { draftId: "theirs", postType: "offer", budget: 100 }, data);
  assert.equal(out.ok, false);
});

test("list_categories_and_niches: lists mains, a main's niches, and query matches", async () => {
  const { data } = fakeData();
  const mains = okOutput<{ items: { categoryId: string }[] }>(await run("list_categories_and_niches", {}, data));
  assert.equal(mains.items.length, 20);
  const subs = okOutput<{ items: { subCategoryId: string }[] }>(await run("list_categories_and_niches", { categoryId: "14" }, data));
  assert.ok(subs.items.length > 0 && subs.items.every((i) => i.subCategoryId.startsWith("14.")));
  const q = okOutput<{ items: { niche: string }[] }>(await run("list_categories_and_niches", { query: "tax" }, data));
  assert.ok(q.items.length > 0);
});
