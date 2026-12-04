import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAT_MODES, modeFromNote, stripModeNote, withModeNote } from "@/lib/concierge/modes";
import { heuristicScript } from "@/lib/concierge/llm/mock";

test("modes: note round-trips and leaves plain text alone", () => {
  for (const m of CHAT_MODES) {
    const text = withModeNote("need a CA", m);
    assert.equal(modeFromNote(text), m);
    assert.equal(stripModeNote(text), "need a CA");
  }
  assert.equal(withModeNote("need a CA", undefined), "need a CA");
  assert.equal(modeFromNote("need a CA"), null);
});

test("modes: the mock follows the picked mode over keywords", () => {
  const call = (text: string) => heuristicScript({ messages: [{ role: "user", content: text }] }).toolCalls ?? [];
  // "find" keywords, but the user picked "Post a request".
  const asRequest = call(withModeNote("find a plumber in Lucknow", "request"));
  assert.equal(asRequest[0]?.name, "draft_post");
  assert.deepEqual((asRequest[0]?.input as { postType: string }).postType, "request");
  assert.equal((asRequest[0]?.input as { headline: string }).headline, "find a plumber in Lucknow");
  assert.equal(call(withModeNote("photography", "work"))[0]?.name, "search_posts");
});
