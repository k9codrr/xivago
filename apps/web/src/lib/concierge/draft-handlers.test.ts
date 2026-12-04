import { test } from "node:test";
import assert from "node:assert/strict";
import { createDraftHandlers, type DraftHandlerDeps } from "@/lib/concierge/draft-handlers";
import type { DemandCreateInput } from "@/lib/validation/demand";
import type { StoredDraft } from "@/lib/concierge/data";
import { fakeData, fakeDraftState, NOW } from "@/lib/concierge/test-fakes";

/** The confirm -> publish path: the only way a draft becomes a post. */

const READY_OFFER: StoredDraft = {
  id: "d1",
  userId: "me",
  conversationId: null,
  postType: "offer",
  fields: { postType: "offer", headline: "Morning yoga classes for beginners", budget: 500, categorySubId: "13.1", locationKind: "online" },
  status: "DRAFT",
  demandId: null,
  confirmTokenHash: null,
  confirmExpiresAt: null,
};

class TpinError extends Error {}

function setup(opts: { userId?: string; draft?: StoredDraft; failCreate?: boolean; clock?: { now: Date } } = {}) {
  const fake = fakeData({ drafts: [opts.draft ?? READY_OFFER] });
  const created: Array<{ userId: string; input: DemandCreateInput; auth: unknown }> = [];
  const clock = opts.clock ?? { now: NOW };
  const deps: DraftHandlerDeps = {
    getUser: async () => ({ id: opts.userId ?? "me", isAdmin: false }),
    isEnabledFor: () => true,
    data: fake.data,
    state: fakeDraftState(fake.drafts),
    secret: () => "test-secret-test-secret",
    async createDemand(userId, input, auth) {
      if (opts.failCreate) throw new TpinError("wrong pin");
      created.push({ userId, input, auth });
      return { demand: { id: `demand${created.length}` }, creditBalance: 30 };
    },
    errorResponse: (e) => (e instanceof TpinError ? new Response(JSON.stringify({ error: { code: "TPIN_INVALID" } }), { status: 403 }) : null),
    now: () => clock.now,
  };
  return { h: createDraftHandlers(deps), created, drafts: fake.drafts };
}

const req = (body: unknown) => new Request("http://test", { method: "POST", body: JSON.stringify(body) });
const AUTH = { tpin: "482913", expectedCredits: 10 };

async function confirm(h: ReturnType<typeof setup>["h"]) {
  const res = await h.confirm("d1");
  assert.equal(res.status, 200);
  return ((await res.json()) as { token: string; credits: number });
}

test("publish: confirm token + T-PIN creates exactly one post through createDemand", async () => {
  const { h, created, drafts } = setup();
  const { token, credits } = await confirm(h);
  assert.equal(credits, 10);
  const res = await h.publish("d1", req({ token, auth: AUTH }));
  assert.equal(res.status, 201);
  assert.equal(created.length, 1);
  assert.equal(created[0]!.input.postType, "PROMOTE");
  assert.equal(created[0]!.input.summary, "Morning yoga classes for beginners");
  assert.deepEqual(created[0]!.auth, AUTH, "the T-PIN goes to the same check as POST /api/demands");
  assert.equal(drafts.get("d1")?.status, "PUBLISHED");

  // Replaying the same token does nothing.
  const replay = await h.publish("d1", req({ token, auth: AUTH }));
  assert.equal(replay.status, 409);
  assert.equal(created.length, 1);
});

test("publish: without a confirm token nothing is created", async () => {
  const { h, created } = setup();
  assert.equal((await h.publish("d1", req({ token: "x".repeat(20), auth: AUTH }))).status, 403);
  assert.equal((await h.publish("d1", req({ auth: AUTH }))).status, 400);
  assert.equal(created.length, 0);
});

test("publish: a token for another user's draft is useless", async () => {
  const { h } = setup();
  const { token } = await confirm(h);
  const other = setup({ userId: "intruder" });
  assert.equal((await other.h.publish("d1", req({ token, auth: AUTH }))).status, 404);
});

test("publish: editing the draft after confirming invalidates the token", async () => {
  const { h, created } = setup();
  const { token } = await confirm(h);
  const patched = await h.patch("d1", new Request("http://test", { method: "PATCH", body: JSON.stringify({ fields: { budget: 900 } }) }));
  assert.equal(patched.status, 200);
  assert.equal((await h.publish("d1", req({ token, auth: AUTH }))).status, 403);
  assert.equal(created.length, 0);
});

test("publish: expired confirmation is refused", async () => {
  const clock = { now: NOW };
  const { h, created } = setup({ clock });
  const { token } = await confirm(h);
  clock.now = new Date(NOW.getTime() + 11 * 60 * 1000);
  const res = await h.publish("d1", req({ token, auth: AUTH }));
  assert.equal(res.status, 403);
  assert.equal(created.length, 0);
});

test("publish: a wrong T-PIN keeps the draft confirmable; two taps at once post once", async () => {
  const failing = setup({ failCreate: true });
  const { token } = await confirm(failing.h);
  assert.equal((await failing.h.publish("d1", req({ token, auth: AUTH }))).status, 403);
  assert.equal(failing.drafts.get("d1")?.status, "CONFIRMED");

  const { h, created } = setup();
  const t = await confirm(h);
  const [a, b] = await Promise.all([h.publish("d1", req({ token: t.token, auth: AUTH })), h.publish("d1", req({ token: t.token, auth: AUTH }))]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  assert.equal(created.length, 1);
});

test("confirm: an incomplete draft can't be confirmed", async () => {
  const { h } = setup({ draft: { ...READY_OFFER, fields: { postType: "offer", headline: "Yoga" } } });
  const res = await h.confirm("d1");
  assert.equal(res.status, 400);
  const body = (await res.json()) as { error: { details: { missing: Array<{ field: string }> } } };
  assert.deepEqual(body.error.details.missing.map((m) => m.field).sort(), ["budget", "categorySubId", "location"]);
});
