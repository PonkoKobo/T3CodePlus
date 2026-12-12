import assert from "node:assert/strict";
import test from "node:test";
import { answerCreditsRequest, cleanAccounts, requestRelayedCredits } from "../src/core/creditsRelay.js";

const checkedAt = "2026-12-10T02:00:00.000Z";
const desktopResult = {
  codex: { snapshot: { kind: "balance", balance: "12", checkedAt, windows: [{ remaining: 40, minutes: 10080 }], leak: "x" } },
  openrouter: { error: "Set OPENROUTER_MANAGEMENT_KEY for account credits." },
};

function folder() {
  const files = new Map();
  return {
    files,
    read: async (path) => files.has(path) ? { contents: files.get(path) } : { exists: false },
    write: async (path, contents) => { files.set(path, contents); },
  };
}

function clock() {
  let time = 0;
  return { now: () => time, sleep: async (ms) => { time += ms; } };
}

test("a remote request is answered by the desktop with only the cleaned balances", async () => {
  const workspace = folder();
  const state = {};
  const { now, sleep } = clock();
  let reads = 0;
  const desktop = () => answerCreditsRequest(workspace, async () => { reads++; return desktopResult; }, state, { now });
  const wait = async (ms) => { await sleep(ms); await desktop(); };
  const accounts = await requestRelayedCredits(workspace, { now, sleep: wait });
  assert.equal(reads, 1);
  assert.deepEqual(accounts.codex, { snapshot: { kind: "balance", balance: "12", checkedAt, windows: [{ remaining: 40, minutes: 10080 }] } });
  assert.match(accounts.openrouter.error, /Check this account/);
  assert.equal(workspace.files.get(".t3plus-credits/.gitignore"), "# T3CodePlus relayed balances\n*\n");
  assert.equal(await answerCreditsRequest(workspace, async () => desktopResult, state, { now }), false);
  assert.equal(reads, 1);
});

test("the remote stops waiting with guidance when the desktop never answers", async () => {
  const { now, sleep } = clock();
  await assert.rejects(requestRelayedCredits(folder(), { now, sleep, timeoutMs: 5000 }), /Share balances with remote sessions/);
});

test("the desktop rate limits lookups and reports a failed lookup", async () => {
  const workspace = folder();
  const state = {};
  let time = 0;
  const now = () => time;
  const ask = (id) => workspace.write(".t3plus-credits/request.json", JSON.stringify({ version: 1, id, requestedAt: now() }));
  await ask("a".repeat(32));
  assert.equal(await answerCreditsRequest(workspace, async () => { throw new Error("Codex is missing."); }, state, { now }), true);
  const failed = JSON.parse(workspace.files.get(".t3plus-credits/balances.json"));
  assert.match(failed.accounts.codex.error, /Check this account/);
  await ask("b".repeat(32));
  time = 1000;
  assert.equal(await answerCreditsRequest(workspace, async () => desktopResult, state, { now }), false);
  time = 11_000;
  assert.equal(await answerCreditsRequest(workspace, async () => desktopResult, state, { now }), true);
});

test("malformed or hostile results never reach the page", () => {
  const accounts = cleanAccounts({
    codex: { snapshot: { kind: "balance", balance: "<img src=x>", checkedAt } },
    openrouter: { snapshot: { kind: "spend", daily: 1, weekly: "2", monthly: 3, checkedAt } },
  });
  assert.match(accounts.codex.error, /Check this account/);
  assert.match(accounts.openrouter.error, /Check this account/);
});

test("stale requests and consent withdrawn during a lookup do not publish balances", async () => {
  const workspace = folder();
  const state = {};
  const ask = (requestedAt) => workspace.write(".t3plus-credits/request.json", JSON.stringify({
    version: 1, id: "a".repeat(32), requestedAt,
  }));
  const now = () => 180_000;
  await ask(0);
  assert.equal(await answerCreditsRequest(workspace, () => assert.fail("stale request triggered a lookup"), state, { now }), false);
  let enabled = true;
  await ask(now());
  assert.equal(await answerCreditsRequest(workspace, async () => {
    enabled = false;
    return desktopResult;
  }, state, { now, canShare: () => enabled }), false);
  assert.equal(workspace.files.has(".t3plus-credits/balances.json"), false);
});

test("two overlapping remote checks can share one desktop lookup", async () => {
  const workspace = folder();
  const state = {};
  const { now, sleep } = clock();
  let second;
  let reads = 0;
  const first = requestRelayedCredits(workspace, { now, sleep: async (ms) => {
    await sleep(ms);
    second = requestRelayedCredits(workspace, { now, sleep: async (delay) => {
      await sleep(delay);
      await answerCreditsRequest(workspace, async () => { reads++; return desktopResult; }, state, { now });
    } });
    await second;
  } });
  assert.deepEqual(await first, await second);
  assert.equal(reads, 1);
});

test("a different .gitignore in the credits folder is not overwritten", async () => {
  const workspace = folder();
  workspace.files.set(".t3plus-credits/.gitignore", "keep");
  await assert.rejects(requestRelayedCredits(workspace), /different \.gitignore/);
});
