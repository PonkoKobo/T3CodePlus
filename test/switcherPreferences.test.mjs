import { test } from "node:test";
import assert from "node:assert/strict";
import { directionKey, effortDirection, layoutKey, savePreference, switcherLayout } from "../src/core/switcherPreferences.js";
import { pageStart } from "../src/core/switcherView.js";

test("each switcher has its own local layout and invalid values use the right default", t => {
  const saved = new Map([["t3p.effort-direction", "down"], [layoutKey("projects"), "constructor"]]);
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable:true, value:{
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  }});
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  const read = () => ["models","projects","effort"].map(switcherLayout);
  assert.deepEqual(read(), ["wheel","vertical","vertical"]);
  assert.equal(effortDirection(), "down");
  assert.ok(savePreference(layoutKey("projects"), "wheel"));
  assert.ok(savePreference(layoutKey("models"), "horizontal"));
  assert.deepEqual(read(), ["horizontal","wheel","vertical"]);
  assert.equal(saved.get(directionKey), "down");
  const store = localStorage.setItem;
  localStorage.setItem = () => { throw new Error("Storage unavailable"); };
  assert.equal(savePreference(layoutKey("effort"), "wheel"), false);
  assert.deepEqual(read(), ["horizontal","wheel","wheel"]);
  localStorage.setItem = store;
  assert.ok(savePreference(layoutKey("effort"), "horizontal"));
  assert.equal(switcherLayout("effort"), "horizontal");
  assert.equal(effortDirection(), "down");
});

test("switcher paging wraps short final pages and leaves single-page choices alone", () => {
  assert.equal(pageStart(-1, 0, 1), -1);
  assert.equal(pageStart(6, 9, 1), 6);
  assert.equal(pageStart(8, 10, 1), 9);
  assert.equal(pageStart(9, 10, 1), 0);
  assert.equal(pageStart(-1, 19, -1), 18);
  assert.equal(pageStart(18, 19, -1), 9);
});
