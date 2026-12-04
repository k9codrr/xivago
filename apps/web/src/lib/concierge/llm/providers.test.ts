import { test } from "node:test";
import assert from "node:assert/strict";
import { createGeminiProvider, toGeminiContents, toGeminiTools } from "@/lib/concierge/llm/gemini";
import { createFallbackProvider } from "@/lib/concierge/llm/fallback";
import { LlmUnavailableError, type LlmProvider, type LlmTurnRequest } from "@/lib/concierge/llm/types";
import { TOOL_DEFINITIONS } from "@/lib/concierge/agent";

/** Gemini adapter (against a fake HTTP server) and the provider fallback chain. */

const baseReq = (): LlmTurnRequest => ({
  system: "sys",
  messages: [{ role: "user", content: "need a CA" }],
  tools: TOOL_DEFINITIONS,
  maxTokens: 512,
  signal: new AbortController().signal,
});

function sse(chunks: unknown[], status = 200): Response {
  const body = chunks.map((c) => `data: ${JSON.stringify(c)}\r\n\r\n`).join("");
  return new Response(body, { status, headers: { "Content-Type": "text/event-stream" } });
}

test("gemini: history translates both ways, thinking dropped, tool names recovered", () => {
  const contents = toGeminiContents([
    { role: "user", content: "find a CA" },
    {
      role: "assistant",
      content: [
        { type: "thinking", thinking: "hmm", signature: "sig" },
        { type: "text", text: "Searching." },
        { type: "tool_use", id: "toolu_1", name: "search_posts", input: { type: "offer", query: "ca" } },
      ],
    },
    { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_1", content: "<tool_data>[]</tool_data>" }] },
    { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_x", content: "boom", is_error: true }] },
  ]);
  assert.deepEqual(contents[0], { role: "user", parts: [{ text: "find a CA" }] });
  assert.equal(contents[1]!.role, "model");
  assert.equal(contents[1]!.parts.length, 2, "thinking block dropped");
  assert.equal(contents[1]!.parts[1]!.functionCall?.name, "search_posts");
  assert.equal(contents[1]!.parts[1]!.thoughtSignature, "skip_thought_signature_validator", "unknown calls get the placeholder signature");
  assert.deepEqual(contents[2]!.parts[0]!.functionResponse, { name: "search_posts", id: "toolu_1", response: { result: "<tool_data>[]</tool_data>" } });
  assert.deepEqual(contents[3]!.parts[0]!.functionResponse?.response, { error: "boom" });
});

test("gemini: every concierge tool becomes a declaration without $schema", () => {
  const [decls] = toGeminiTools(TOOL_DEFINITIONS);
  assert.equal(decls!.functionDeclarations.length, TOOL_DEFINITIONS.length);
  for (const d of decls!.functionDeclarations) assert.ok(!("$schema" in d.parametersJsonSchema));
});

test("gemini: streams text, returns function calls and keeps their signatures for the next request", async () => {
  const bodies: string[] = [];
  const fetchImpl: typeof fetch = async (_url, init) => {
    bodies.push(String(init?.body));
    return sse([
      { candidates: [{ content: { parts: [{ text: "thinking about it", thought: true }] } }] },
      { candidates: [{ content: { parts: [{ text: "Let me " }] } }] },
      { candidates: [{ content: { parts: [{ text: "look." }, { functionCall: { name: "search_posts", args: { type: "offer", query: "ca" } }, thoughtSignature: "SIG123" }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20 } },
    ]);
  };
  const p = createGeminiProvider({ apiKey: "k", model: "gemini-test", timeoutMs: 5000, fetchImpl });
  const deltas: string[] = [];
  const res = await p.streamTurn(baseReq(), (d) => deltas.push(d));
  assert.deepEqual(deltas, ["Let me ", "look."], "thoughts are not shown");
  assert.equal(res.stopReason, "tool_use");
  assert.equal(res.inputTokens, 100);
  assert.deepEqual(res.content[0], { type: "text", text: "Let me look." });
  const call = res.content[1]!;
  assert.ok(call.type === "tool_use" && call.name === "search_posts");

  const sent = JSON.parse(bodies[0]!) as { systemInstruction: unknown; generationConfig: { maxOutputTokens: number } };
  assert.deepEqual(sent.systemInstruction, { parts: [{ text: "sys" }] });
  assert.equal(sent.generationConfig.maxOutputTokens, 512);

  // Replaying that call sends Gemini its own signature back.
  const replay = toGeminiContents([{ role: "assistant", content: [call] }]);
  assert.equal(replay[0]!.parts[0]!.thoughtSignature, "SIG123");
});

test("gemini: retries 429 then succeeds; bad key fails without retry; safety blocks are refusals", async () => {
  let calls = 0;
  const flaky: typeof fetch = async () => (++calls === 1 ? new Response("{}", { status: 429 }) : sse([{ candidates: [{ content: { parts: [{ text: "ok" }] }, finishReason: "STOP" }] }]));
  const res = await createGeminiProvider({ apiKey: "k", model: "m", timeoutMs: 5000, fetchImpl: flaky }).streamTurn(baseReq(), () => {});
  assert.equal(calls, 2);
  assert.equal(res.stopReason, "end_turn");

  let authCalls = 0;
  const denied: typeof fetch = async () => {
    authCalls++;
    return new Response("{}", { status: 403 });
  };
  await assert.rejects(createGeminiProvider({ apiKey: "bad", model: "m", timeoutMs: 5000, fetchImpl: denied }).streamTurn(baseReq(), () => {}), (e: unknown) => e instanceof LlmUnavailableError && !e.retryable);
  assert.equal(authCalls, 1);

  const blocked: typeof fetch = async () => sse([{ promptFeedback: { blockReason: "SAFETY" } }]);
  const refused = await createGeminiProvider({ apiKey: "k", model: "m", timeoutMs: 5000, fetchImpl: blocked }).streamTurn(baseReq(), () => {});
  assert.equal(refused.stopReason, "refusal");
});

// ── Fallback chain ───────────────────────────────────────────────────────────

function fake(name: string, behaviour: "ok" | "down" | "stream-then-down" | "crash"): LlmProvider & { calls: number } {
  const p = {
    name,
    calls: 0,
    async streamTurn(_req: LlmTurnRequest, onText: (d: string) => void) {
      p.calls++;
      if (behaviour === "down") throw new LlmUnavailableError("busy", true);
      if (behaviour === "crash") throw new TypeError("bug");
      if (behaviour === "stream-then-down") {
        onText("partial");
        throw new LlmUnavailableError("dropped", true);
      }
      onText(`from ${name}`);
      return { content: [{ type: "text" as const, text: `from ${name}` }], stopReason: "end_turn" as const, inputTokens: 0, outputTokens: 0 };
    },
  };
  return p;
}

test("fallback: a failing provider hands over, then sits out a cooldown", async () => {
  let clock = 0;
  const claude = fake("claude", "down");
  const gem = fake("gemini", "ok");
  const switched: string[] = [];
  const chain = createFallbackProvider([claude, gem], { cooldownMs: 1000, now: () => clock, onFallback: (from, to) => switched.push(`${from}>${to}`) });

  const first = await chain.streamTurn(baseReq(), () => {});
  assert.deepEqual(first.content, [{ type: "text", text: "from gemini" }]);
  assert.deepEqual(switched, ["claude>gemini"]);

  await chain.streamTurn(baseReq(), () => {});
  assert.equal(claude.calls, 1, "skipped during cooldown");
  clock = 2000;
  await chain.streamTurn(baseReq(), () => {});
  assert.equal(claude.calls, 2, "tried again after cooldown");
});

test("fallback: no switch after text has streamed, on aborts, or on programming errors", async () => {
  await assert.rejects(createFallbackProvider([fake("a", "stream-then-down"), fake("b", "ok")]).streamTurn(baseReq(), () => {}), /dropped/);
  await assert.rejects(createFallbackProvider([fake("a", "crash"), fake("b", "ok")]).streamTurn(baseReq(), () => {}), TypeError);
  const aborted = new AbortController();
  aborted.abort();
  await assert.rejects(createFallbackProvider([fake("a", "down"), fake("b", "ok")]).streamTurn({ ...baseReq(), signal: aborted.signal }, () => {}), /busy/);
  // Everything down: the last error surfaces.
  await assert.rejects(createFallbackProvider([fake("a", "down"), fake("b", "down")]).streamTurn(baseReq(), () => {}), LlmUnavailableError);
});
