import { test } from "node:test";
import assert from "node:assert/strict";
import { isHealthCategory, isRegulatedCategory } from "./disclaimers";

test("regulated: legal, finance, health, IP law by id or name", () => {
  for (const v of ["13", "13.1", "14", "15.2", "18", "Legal & Compliance", "Financial Advisory & Wealth Coaching"]) {
    assert.equal(isRegulatedCategory(v), true, v);
  }
});

test("not regulated: everyday categories", () => {
  for (const v of ["24", "26.1", "Travel", "Education & Tutoring", "Beauty, Fashion & Personal Styling", null, undefined, ""]) {
    assert.equal(isRegulatedCategory(v), false, String(v));
  }
});

test("health line only for health categories", () => {
  assert.equal(isHealthCategory("13.1"), true);
  assert.equal(isHealthCategory("Mental Health & Emotional Wellness"), true);
  assert.equal(isHealthCategory("14"), false);
  assert.equal(isHealthCategory("Legal & Compliance"), false);
});
