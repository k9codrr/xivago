import { test } from "node:test";
import assert from "node:assert/strict";
import { demandCreateSchema } from "@/lib/validation/demand";
import { checkDemandFields } from "@/lib/demand-fields";

function offer(extra: Record<string, unknown> = {}) {
  return demandCreateSchema.parse({
    postType: "PROMOTE",
    summary: "Yoga classes for beginners, online and in person",
    budget: 500,
    serviceAreaType: "ONLINE",
    ...extra,
  });
}

test("checkDemandFields: a valid sub + provider resolves the full category", () => {
  const r = checkDemandFields(offer({ categorySubId: "13.1", categoryProviderId: "13.1.1", tags: ["Anxiety"] }));
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.value.category.categoryParentId, "13");
  assert.equal(r.value.category.categorySubId, "13.1");
  assert.equal(r.value.category.categoryProviderId, "13.1.1");
  assert.deepEqual(r.value.tags, ["anxiety"]);
});

test("checkDemandFields: provider from another sub is rejected", () => {
  const r = checkDemandFields(offer({ categorySubId: "13.1", categoryProviderId: "1.1.1" }));
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.equal(r.code, "INVALID_CATEGORY");
});

test("checkDemandFields: custom tags follow the custom-tag rules", () => {
  const r = checkDemandFields(offer({ tags: ["visit www.spam.com"] }));
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.equal(r.code, "INVALID_TAGS");
});

test("checkDemandFields: custom provider name is normalised and checked", () => {
  const ok = checkDemandFields(offer({ customProviderName: "  Yoga   teacher " }));
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.value.customProviderName, "Yoga teacher");

  const bad = checkDemandFields(offer({ customProviderName: "call 98xx @me" }));
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.code, "INVALID_PROVIDER");
});
