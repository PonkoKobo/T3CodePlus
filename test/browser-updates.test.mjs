import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import vm from "node:vm";

const helper = new URL("../dist/browser-bridge/T3PlusBrowser.exe", import.meta.url);
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const { version } = JSON.parse(read("package.json"));

test("web update status is opt-in and uses a shared cache with manual refresh only in Options", async () => {
  const listeners = { addListener() {} };
  const state = {};
  let send;
  let checks = 0;
  const api = {
    runtime: {
      onInstalled: listeners, onStartup: listeners,
      onMessage: { addListener: (listener) => { send = listener; } },
      getManifest: () => ({ version }),
      getURL: (path) => `chrome-extension://plus/${path}`,
      sendNativeMessage: async (host, request) => {
        assert.equal(host, "com.t3codeplus.updates");
        assert.equal(request.version, version);
        if (request.op === "install") {
          assert.equal(request.target, "9.10.0");
          return { state: "reload", version: "9.10.0" };
        }
        assert.equal(request.op, "check");
        checks++;
        if (checks === 2) return { error: "Local helper setup failure" };
        return { state: "available", version: "9.10.0" };
      },
    },
    storage: {
      onChanged: listeners,
      local: { get: async () => ({ ...state }), set: async (entry) => Object.assign(state, entry) },
    },
    permissions: { contains: async () => true },
    action: { onClicked: listeners },
  };
  vm.runInNewContext(read("extension/background.js"), { chrome: api });
  const check = (force, url) => new Promise((resolve) => {
    assert.equal(send({ type: "t3p-check-browser-update", force }, { url }, resolve), true);
  });
  const page = "https://app.t3.codes/";
  const options = api.runtime.getURL("options.html");
  assert.equal((await check(true, page)).state, "disconnected");
  assert.equal(checks, 0);
  state.browserUpdatesEnabled = true;
  const results = await Promise.all([check(false, page), check(false, page)]);
  assert.ok(results.every((result) => result.version === "9.10.0"));
  await check(true, page);
  assert.equal(checks, 1);
  assert.equal((await check(true, options)).error, "Local helper setup failure");
  assert.equal((await check(false, page)).error, undefined);
  assert.equal(checks, 2);
  state.browserAutoUpdates = true;
  assert.equal((await check(true, options)).state, "reload");
  assert.equal(checks, 3);
});

test("account credits reach the page only after Connect updater and a real click", async () => {
  const listeners = { addListener() {} };
  const state = {};
  let send;
  let reads = 0;
  let release;
  const api = {
    runtime: {
      onInstalled: listeners, onStartup: listeners,
      onMessage: { addListener: (listener) => { send = listener; } },
      getManifest: () => ({ version }),
      getURL: (path) => `chrome-extension://plus/${path}`,
      sendNativeMessage: async (host, request) => {
        assert.equal(host, "com.t3codeplus.updates");
        assert.equal(request.op, "credits");
        assert.deepEqual(Object.keys(request), ["op"]);
        reads++;
        await new Promise((resolve) => { release = resolve; });
        return reads === 3
          ? { error: "Invalid update request." }
          : { codex: { snapshot: { kind: "balance", balance: "5", windows: [] } }, openrouter: { error: "Set a key." } };
      },
    },
    storage: { onChanged: listeners, local: { get: async () => ({ ...state }), set: async (entry) => Object.assign(state, entry) } },
    permissions: { contains: async () => true },
    action: { onClicked: listeners },
  };
  vm.runInNewContext(read("extension/background.js"), { chrome: api });
  const credits = () => new Promise((resolve) => {
    assert.equal(send({ type: "t3p-account-credits" }, { url: "https://app.t3.codes/" }, resolve), true);
  });
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  assert.equal((await credits()).state, "disconnected");
  assert.equal(reads, 0);
  state.browserUpdatesEnabled = true;
  assert.match((await credits()).error, /Allow local balance checks/);
  assert.equal(reads, 0);
  state.allowBalances = true;
  const overlapping = Promise.all([credits(), credits()]);
  await settle();
  release();
  const [first, second] = await overlapping;
  assert.equal(reads, 1);
  assert.deepEqual(first, second);
  assert.equal(first.accounts.codex.snapshot.balance, "5");
  assert.equal(first.accounts.openrouter.error, "Set a key.");

  const second2 = credits();
  await settle();
  release();
  await second2;
  const old = credits();
  await settle();
  release();
  assert.match((await old).error, /updater setup/);

  state.allowBalances = false;
  assert.match((await credits()).error, /Allow local balance checks/);
  assert.equal(reads, 3);

  // The page bridge only forwards balances, and only while the click's user activation is live.
  const posts = [];
  let onPage;
  let active = false;
  const window = {
    addEventListener: (type, listener) => { if (type === "message") onPage = listener; },
    postMessage: (message) => posts.push(message),
  };
  const chrome = {
    runtime: {
      getManifest: () => ({ optional_permissions: ["nativeMessaging"] }),
      sendMessage: async (message) => {
        assert.equal(message.type, "t3p-account-credits");
        assert.deepEqual(Object.keys(message), ["type"]);
        return { accounts: { codex: { snapshot: { kind: "unlimited" } }, openrouter: { error: "x" } } };
      },
    },
  };
  vm.runInNewContext(read("extension/update-status.js"), {
    chrome, window, location: { origin: "https://app.t3.codes" },
    navigator: { get userActivation() { return { isActive: active }; } },
  });
  const ask = async (id, extra = {}) => {
    await onPage({ source: window, origin: "https://app.t3.codes", data: { type: "t3p-account-credits-request", id }, ...extra });
    await settle();
  };
  await ask(1);
  assert.deepEqual(JSON.parse(JSON.stringify(posts.splice(0))), [{ type: "t3p-account-credits", id: 1, error: "Select Check balances again." }]);
  active = true;
  await ask(2, { origin: "https://evil.example" });
  assert.equal(posts.length, 0);
  await ask(3);
  assert.equal(posts[0].id, 3);
  assert.equal(posts[0].accounts.codex.snapshot.kind, "unlimited");
  assert.equal(posts[0].error, undefined);
});

test("Firefox Options links only to a published signed XPI", async () => {
  const nodes = new Map();
  const document = {
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, {
        addEventListener() {}, replaceChildren() {},
        removeAttribute(name) { delete this[name]; },
      });
      return nodes.get(id);
    },
  };
  let result = { state: "awaiting-signature", version: "9.10.0" };
  const browser = {
    storage: { local: { get: async () => ({}) } },
    runtime: {
      getManifest: () => ({ version, optional_permissions: ["nativeMessaging"], browser_specific_settings: { gecko: {} } }),
      getPlatformInfo: async () => ({ os: "win" }),
      sendMessage: async () => result,
    },
  };
  vm.runInNewContext(read("extension/options.js"), { browser, document });
  const refresh = () => new Promise((resolve) => setImmediate(resolve));
  await refresh();
  const status = nodes.get("update-status");
  const link = nodes.get("signed-update");
  assert.match(status.textContent, /signed Firefox XPI is pending/);
  assert.equal(link.hidden, true);

  result = { state: "signed-update", version: "9.10.0" };
  nodes.get("check-updates").onclick();
  await refresh();
  assert.equal(link.hidden, false);
  assert.equal(link.href, "https://github.com/PonkoKobo/t3codeplus/releases/download/v9.10.0/T3CodePlus-extension-firefox-9.10.0.xpi");
  assert.equal(nodes.get("install-update").hidden, true);

  result = { state: "current", version: "9.10.0" };
  nodes.get("check-updates").onclick();
  await refresh();
  assert.equal(link.hidden, true);
  assert.equal(link.href, undefined);
});

test("Windows updater verifies the Chromium ZIP and detects Firefox signing status", {
  skip: process.platform !== "win32" || !existsSync(helper),
  timeout: 45000,
}, async (t) => {
  const root = mkdtempSync(join(tmpdir(), "t3p-update-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const host = join(root, "T3PlusUpdates.exe");
  copyFileSync(helper, host);

  const id = "a".repeat(32);
  const origin = `chrome-extension://${id}/`;
  const folder = join(root, "unpacked edge");
  const manifest = join(folder, "manifest.json");
  mkdirSync(folder);
  const installed = "0.0.1";
  const asset = `T3CodePlus-extension-edge-${version}.zip`;
  writeFileSync(manifest, JSON.stringify({
    name: "T3CodePlus (unofficial)", version: installed, background: { service_worker: "background.js" },
  }));
  writeFileSync(join(folder, "core.js"), "old build");
  const hostManifest = join(root, "com.t3codeplus.updates.edge.json");
  writeFileSync(hostManifest, JSON.stringify({ allowed_origins: [origin] }));
  writeFileSync(hostManifest + ".config", JSON.stringify([folder, process.execPath]));

  // A local fixture for the two GitHub CLI commands. No credentials or registry writes.
  writeFileSync(join(root, "api"), `
    const { existsSync } = require("node:fs");
    const assets = ["${asset}", "SHA256SUMS.txt"];
    if (existsSync("signed")) assets.push("T3CodePlus-extension-firefox-${version}.xpi");
    console.log(JSON.stringify({ tag_name: "v${version}", assets }));
    if (process.argv.includes("--paginate") && existsSync("older-signed")) {
      for (const old of ["0.0.2", "0.0.10"]) {
        console.log(JSON.stringify({ tag_name: "v" + old, assets: ["T3CodePlus-extension-firefox-" + old + ".xpi"] }));
      }
    }
  `);
  const archive = new URL(`../release/${asset}`, import.meta.url);
  copyFileSync(archive, join(root, asset));
  const sums = read("release/SHA256SUMS.txt");
  writeFileSync(join(root, "sums"), `${"0".repeat(64)}  ${asset}\n`);
  writeFileSync(join(root, "release"), `
    const { copyFileSync } = require("node:fs");
    const { join } = require("node:path");
    const output = process.argv[process.argv.indexOf("--dir") + 1];
    copyFileSync("${asset}", join(output, "${asset}"));
    copyFileSync("sums", join(output, "SHA256SUMS.txt"));
  `);

  async function ask(op, target, sender = origin, loaded = installed) {
    const child = spawn(host, [sender].flat(), { windowsHide: true });
    const closed = once(child, "close");
    const out = [];
    const errors = [];
    child.stdout.on("data", (chunk) => out.push(chunk));
    child.stderr.on("data", (chunk) => errors.push(chunk));
    const request = Buffer.from(JSON.stringify({ op, version: loaded, target }));
    const header = Buffer.alloc(4);
    header.writeInt32LE(request.length);
    child.stdin.end(Buffer.concat([header, request]));
    assert.equal((await closed)[0], 0, Buffer.concat(errors).toString());
    const reply = Buffer.concat(out);
    assert.equal(reply.readInt32LE(0), reply.length - 4);
    return JSON.parse(reply.subarray(4));
  }

  assert.match((await ask("check", undefined, origin.replace("aaaa", "bbbb"))).error, /Register this extension/);
  assert.deepEqual(await ask("check"), { state: "available", version });
  assert.deepEqual(await ask("install", "0.0.2"), { state: "available", version });
  assert.match((await ask("install", version)).error, /failed its checksum/);
  assert.equal(readFileSync(join(folder, "core.js"), "utf8"), "old build");
  assert.equal(existsSync(folder + ".t3p-previous"), false);

  writeFileSync(join(root, "sums"), sums);
  assert.deepEqual(await ask("install", version), { state: "reload", version });
  assert.equal(JSON.parse(readFileSync(manifest, "utf8")).version, version);
  assert.equal(readFileSync(join(folder + ".t3p-previous", "core.js"), "utf8"), "old build");
  assert.deepEqual(await ask("check"), { state: "reload", version });
  assert.deepEqual(await ask("check", undefined, origin, version), { state: "current", version });

  const firefoxId = "t3codeplus@unofficial.addon";
  const firefoxManifest = join(root, "com.t3codeplus.updates.firefox.json");
  writeFileSync(firefoxManifest, JSON.stringify({ allowed_extensions: [firefoxId] }));
  writeFileSync(firefoxManifest + ".config", JSON.stringify(["", process.execPath]));
  const firefox = [firefoxManifest, firefoxId];
  assert.match((await ask("check", undefined, [firefoxManifest, "other@example.test"])).error, /Register this extension/);
  assert.deepEqual(await ask("check", undefined, firefox), { state: "awaiting-signature", version });
  writeFileSync(join(root, "older-signed"), "");
  assert.deepEqual(await ask("check", undefined, firefox), { state: "signed-update", version: "0.0.10" });
  assert.deepEqual(await ask("check", undefined, firefox, "0.0.10"), { state: "awaiting-signature", version });
  writeFileSync(join(root, "signed"), "");
  assert.deepEqual(await ask("check", undefined, firefox), { state: "signed-update", version });
  assert.match((await ask("install", version, firefox)).error, /Firefox installs signed updates/);
  assert.deepEqual(await ask("check", undefined, firefox, version), { state: "current", version });

  // Credits work on every registered browser and report each account separately. A local fixture
  // stands in for Codex (node.exe preloaded to speak its app-server protocol); OpenRouter has no
  // key, so no real account or network lookup runs.
  const fake = join(root, "fake-codex.cjs");
  writeFileSync(fake, `
    if (!globalThis.fakeCodex) {
      globalThis.fakeCodex = true;
      const Module = require("node:module");
      const resolve = Module._resolveFilename;
      Module._resolveFilename = function (request, ...rest) {
        return request.endsWith("app-server") ? __filename : resolve.call(this, request, ...rest);
      };
      let buffer = "";
      process.stdin.on("data", (chunk) => {
        buffer += chunk;
        for (let end; (end = buffer.indexOf("\\n")) >= 0;) {
          const message = JSON.parse(buffer.slice(0, end));
          buffer = buffer.slice(end + 1);
          if (message.id === 1) console.log(JSON.stringify({ id: 1, result: {} }));
          if (message.id === 2) console.log(JSON.stringify({ id: 2, result: { rateLimitsByLimitId: { codex: {
            credits: { balance: "12.5" },
            primary: { usedPercent: 40, windowDurationMins: 300 },
            secondary: { usedPercent: 11, windowDurationMins: 10080 },
          } } } }));
        }
      });
    }
  `);
  const codex = join(root, "codex.exe");
  copyFileSync(process.execPath, codex);
  const saved = { ...process.env };
  const environment = { PATH: root, LOCALAPPDATA: root, OPENROUTER_API_KEY: "", OPENROUTER_MANAGEMENT_KEY: "" };
  Object.assign(process.env, environment, { NODE_OPTIONS: `--require "${fake.replaceAll("\\", "/")}"` });
  try {
    for (const sender of [origin, firefox]) {
      const credits = await ask("credits", undefined, sender);
      assert.equal(credits.codex.error, undefined);
      const { snapshot } = credits.codex;
      assert.equal(snapshot.kind, "balance");
      assert.equal(snapshot.balance, "12.5");
      assert.deepEqual(JSON.parse(JSON.stringify(snapshot.windows)), [
        { remaining: 60, minutes: 300 }, { remaining: 89, minutes: 10080 },
      ]);
      assert.ok(Number.isFinite(Date.parse(snapshot.checkedAt)));
      assert.match(credits.openrouter.error, /Set OPENROUTER_MANAGEMENT_KEY/);
    }
    rmSync(codex);
    const missing = await ask("credits");
    assert.match(missing.codex.error, /Install the Codex CLI/);
    assert.equal(missing.codex.snapshot, undefined);
    assert.match((await ask("credits", undefined, origin.replace("aaaa", "bbbb"))).error, /Register this extension/);
  } finally {
    for (const key of [...Object.keys(environment), "NODE_OPTIONS"]) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
});
