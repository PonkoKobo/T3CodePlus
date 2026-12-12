import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCodexCredits } from "../desktop/codex-credits.mjs";

test("Codex credits use the Codex account bucket and preserve exact decimal balances", () => {
  assert.deepEqual(parseCodexCredits({
    rateLimits: { limitId: "other", credits: { balance: "99" } },
    rateLimitsByLimitId: { codex: { credits: { balance: "14.035" } } },
  }), { kind: "balance", balance: "14.035" });
  assert.deepEqual(parseCodexCredits({
    rateLimits: { credits: { balance: "0", hasCredits: false } },
  }), { kind: "balance", balance: "0" });
  assert.deepEqual(parseCodexCredits({
    rateLimits: { limitId: "other", credits: { balance: "99" } },
  }), { kind: "unreported" });
});

test("Codex credits distinguish unknown balance, no credits, and unlimited", () => {
  const parse = (credits) => parseCodexCredits({ rateLimits: { limitId: "codex", credits } });
  assert.deepEqual(parse(null), { kind: "unreported" });
  assert.deepEqual(parse({ hasCredits: true, balance: " " }), { kind: "unreported" });
  assert.deepEqual(parse({ hasCredits: false }), { kind: "none" });
  assert.deepEqual(parse({ unlimited: true, balance: "0" }), { kind: "unlimited" });
});
