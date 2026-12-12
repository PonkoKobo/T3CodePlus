import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_BUDGET, MAX_BUDGET, MIN_BUDGET, SNOOZE_GROWTH,
  clampBudget, effectiveBudget, formatTokens, guardsPrompt, overBudget, parseBudgets, sendsOnEnter,
} from "../src/core/contextBudget.js";

test("budgets accept plain numbers and k/m suffixes within range", () => {
  assert.equal(clampBudget(150000), 150000);
  assert.equal(clampBudget("150k"), 150000);
  assert.equal(clampBudget(" 1.2M "), 1200000);
  assert.equal(clampBudget("300,000"), 300000);
  assert.equal(clampBudget(5), MIN_BUDGET);
  assert.equal(clampBudget("9m"), MAX_BUDGET);
  for (const bad of [undefined, null, "", "abc", "12kk", NaN, Infinity, {}, []]) assert.equal(clampBudget(bad), null);
});

test("stored budgets fall back to the default and drop bad entries", () => {
  assert.deepEqual(parseBudgets(null), { default: DEFAULT_BUDGET, models: {}, threads: {} });
  assert.deepEqual(parseBudgets("{"), { default: DEFAULT_BUDGET, models: {}, threads: {} });
  assert.deepEqual(parseBudgets("[1]"), { default: DEFAULT_BUDGET, models: {}, threads: {} });
  assert.deepEqual(
    parseBudgets('{"default":"120k","models":{"model-a":300000,"":5,"model-b":"x"}}'),
    { default: 120000, models: { "model-a": 300000 }, threads: {} },
  );
});

test("the default budget stays under small windows and the native auto-compact point", () => {
  const budgets = parseBudgets(null);
  assert.deepEqual(effectiveBudget(budgets, { model: "m", maxTokens: 1_000_000 }), { budget: 200000, source: "default" });
  assert.deepEqual(effectiveBudget(budgets, { model: "m", maxTokens: 200_000 }), { budget: 150000, source: "window" });
  assert.deepEqual(
    effectiveBudget(budgets, { model: "m", maxTokens: 1_000_000, autoCompactThreshold: 160_000 }),
    { budget: 144000, source: "auto-compact" },
  );
  assert.deepEqual(effectiveBudget(budgets, {}), { budget: 200000, source: "default" });
});

test("a per-model budget wins but never exceeds the window", () => {
  const budgets = parseBudgets('{"models":{"big":400000,"small":400000}}');
  assert.deepEqual(effectiveBudget(budgets, { model: "big", maxTokens: 1_000_000, autoCompactThreshold: 300_000 }),
    { budget: 400000, source: "model" });
  assert.deepEqual(effectiveBudget(budgets, { model: "small", maxTokens: 272_000 }), { budget: 272000, source: "model" });
});

test("a per-thread budget beats the model budget but never exceeds the window", () => {
  const budgets = parseBudgets('{"models":{"m":300000},"threads":{"t1":500000,"t2":"x"}}');
  assert.deepEqual(budgets.threads, { t1: 500000 });
  assert.deepEqual(effectiveBudget(budgets, { model: "m", thread: "t1", maxTokens: 1_000_000 }), { budget: 500000, source: "thread" });
  assert.deepEqual(effectiveBudget(budgets, { model: "m", thread: "t1", maxTokens: 400_000 }), { budget: 400000, source: "thread" });
  assert.deepEqual(effectiveBudget(budgets, { model: "m", thread: "other" }), { budget: 300000, source: "model" });
});

test("over budget asks once, then again only after the thread grows", () => {
  assert.equal(overBudget(199_999, 200_000), false);
  assert.equal(overBudget(200_000, 200_000), true);
  assert.equal(overBudget(null, 200_000), false);
  assert.equal(overBudget(250_000, null), false);
  assert.equal(overBudget(210_000, 200_000, 205_000), false);
  assert.equal(overBudget(205_000 + SNOOZE_GROWTH, 200_000, 205_000), true);
});

test("token labels and which prompts are guarded", () => {
  assert.equal(formatTokens(200000), "200k");
  assert.equal(formatTokens(1000000), "1M");
  assert.equal(formatTokens(1250000), "1.3M");
  assert.equal(formatTokens(950), "950");
  assert.equal(formatTokens(undefined), "?");
  assert.equal(guardsPrompt("fix the bug"), true);
  assert.equal(guardsPrompt("   "), false);
  assert.equal(guardsPrompt("/compact"), false);
  assert.equal(guardsPrompt(undefined), false);
});

test("Enter counts as a send only where T3's send shortcut sends", () => {
  const key = (extra = {}) => ({ key: "Enter", code: "Enter", keyCode: 13, ...extra });
  assert.equal(sendsOnEnter(key(), "hi"), true);
  assert.equal(sendsOnEnter(key({ ctrlKey: true }), "hi"), true);
  for (const extra of [{ shiftKey: true }, { altKey: true }, { repeat: true }, { isComposing: true }, { keyCode: 229 }, { code: "" }]) {
    assert.equal(sendsOnEnter(key(extra), "hi"), false, JSON.stringify(extra));
  }
  assert.equal(sendsOnEnter(key({ key: "a" }), "hi"), false);
  assert.equal(sendsOnEnter(key(), "hi", "mod-enter"), false);
  assert.equal(sendsOnEnter(key({ metaKey: true }), "hi", "mod-enter"), true);
  assert.equal(sendsOnEnter(key(), "one line", "mod-enter-multiline"), true);
  assert.equal(sendsOnEnter(key(), "two\nlines", "mod-enter-multiline"), false);
  assert.equal(sendsOnEnter(key({ ctrlKey: true }), "two\nlines", "mod-enter-multiline"), true);
});
