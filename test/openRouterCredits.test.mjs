import assert from "node:assert/strict";
import { test } from "node:test";
import { readOpenRouterCredits } from "../desktop/openrouter-credits.mjs";

test("OpenRouter queries account credits with the management key and preserves negative balances", async () => {
  const result = await readOpenRouterCredits(" fixture-key ", async (url, options) => {
    assert.equal(url, "https://openrouter.ai/api/v1/credits");
    assert.equal(options.headers.Authorization, "Bearer fixture-key");
    assert.equal(options.redirect, "error");
    return Response.json({ data: { total_credits: 10, total_usage: 11.25, extra: "discard me" } });
  });
  assert.equal(result.balance, -1.25);
  assert.equal(result.kind, "balance");
  assert.ok(Number.isFinite(Date.parse(result.checkedAt)));
  assert.deepEqual(Object.keys(result).sort(), ["balance", "checkedAt", "kind"]);
});

test("OpenRouter reports setup and service errors without exposing the key or response", async () => {
  await assert.rejects(readOpenRouterCredits("  ", () => assert.fail("no request expected")), /Set OPENROUTER_MANAGEMENT_KEY/);
  await assert.rejects(readOpenRouterCredits("fixture-key", () => new Response("private body", { status: 403 })), /rejected the management key/);
  await assert.rejects(readOpenRouterCredits("fixture-key", () => Response.json({ data: { total_credits: 10 } })), /valid credit balance/);
  await assert.rejects(readOpenRouterCredits("fixture-key", () => { throw new Error("private detail"); }), /Could not connect to OpenRouter/);
});
