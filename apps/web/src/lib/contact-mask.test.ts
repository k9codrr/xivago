import { test } from "node:test";
import assert from "node:assert/strict";
import { MASK, maskContactDetails } from "./contact-mask";

test("masks Indian mobile numbers in common formats", () => {
  for (const n of ["9876543210", "+91 98765 43210", "098765-43210", "+91-9876543210", "98765 43210"]) {
    const r = maskContactDetails(`Call me on ${n} please`);
    assert.equal(r.masked, true, n);
    assert.equal(r.text, `Call me on ${MASK} please`, n);
  }
});

test("masks email addresses", () => {
  const r = maskContactDetails("Mail a.b+c@example.co.in for details");
  assert.equal(r.text, `Mail ${MASK} for details`);
});

test("leaves prices, years and short numbers alone", () => {
  const s = "Budget 50000, need it by 2027, 3 rooms, pin 560001";
  const r = maskContactDetails(s);
  assert.equal(r.masked, false);
  assert.equal(r.text, s);
});
