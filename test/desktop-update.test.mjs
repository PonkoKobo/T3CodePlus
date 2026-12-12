import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { applyDesktopUpdate, readDesktopUpdate } from "../desktop/update.mjs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url)));
const archive = new URL(`../release/T3CodePlus-${version}.zip`, import.meta.url);

test("desktop update uses the release package and preserves preferences and runtime", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "t3p-desktop-update-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const configPath = join(dir, "config.json");
  const saved = { version: "0.0.1", desktopAutoUpdates: true, telemetryOff: true, quickLaunchers: [{ id: "fixture" }] };
  writeFileSync(configPath, JSON.stringify(saved));
  writeFileSync(join(dir, "runtime.txt"), "test-runtime");
  writeFileSync(join(dir, "launch.mjs"), "// old launcher");
  const files = readDesktopUpdate(readFileSync(archive), version);
  assert.throws(() => readDesktopUpdate(readFileSync(archive), "0.0.1"), /invalid/);
  assert.ok(files.has("update.mjs"));
  assert.ok(!files.has("config.json"));
  applyDesktopUpdate(dir, version, files);
  assert.deepEqual(readFileSync(join(dir, "launch.mjs")), files.get("launch.mjs"));
  const { installedAt, ...updated } = JSON.parse(readFileSync(configPath));
  assert.ok(installedAt);
  assert.deepEqual(updated, { ...saved, version });
  assert.equal(readFileSync(join(dir, "runtime.txt"), "utf8"), "test-runtime");
});

test("desktop update rolls replaced files back if an installation path is unusable", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "t3p-desktop-update-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  writeFileSync(join(dir, "launch.mjs"), "// old launcher");
  mkdirSync(join(dir, "update.mjs"));
  writeFileSync(join(dir, "update.mjs", "owner-file"), "keep");
  const files = new Map([["launch.mjs", "// new launcher"], ["update.mjs", "// updater"]]);
  assert.throws(() => applyDesktopUpdate(dir, version, files), /Expected an installed Plus file/);
  assert.equal(readFileSync(join(dir, "launch.mjs"), "utf8"), "// old launcher");
  assert.equal(readFileSync(join(dir, "update.mjs", "owner-file"), "utf8"), "keep");
});
