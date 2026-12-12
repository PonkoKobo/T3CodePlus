// Installs into a temporary folder with a stand-in "app" file, checks the result, then uninstalls.
// Nothing touches the real install folder, Start Menu, ~/Applications or applications menu.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";

const root = join(import.meta.dirname, "..");
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
// Long-path form: Windows runners report tmpdir() as an 8.3 path (RUNNER~1), but shortcuts resolve to the long one.
const tmp = realpathSync.native(mkdtempSync(join(tmpdir(), "t3p-test-")));
const dir = join(tmp, "install");
const shortcuts = join(tmp, "shortcuts");
const fakeApp = join(tmp, process.platform === "win32" ? "Fake T3 Code.exe" : "fake-t3code");

// Keep every default location inside the temp folder too, in case a code path falls back to one.
const env = {
  ...process.env,
  HOME: tmp,
  USERPROFILE: tmp,
  APPDATA: join(tmp, "appdata"),
  LOCALAPPDATA: join(tmp, "localappdata"),
  XDG_DATA_HOME: join(tmp, "xdg"),
  T3P_APP: "",
};
// A machine-wide telemetry setting would change what the launcher reports.
delete env.T3CODE_TELEMETRY_ENABLED;
const run = (script, args) => execFileSync(process.execPath, [join(root, script), ...args], { env, encoding: "utf8" });

before(() => {
  if (!existsSync(join(root, "dist", "t3p-core.js"))) throw new Error("run `npm run build` first");
  writeFileSync(fakeApp, "not a real app");
});
after(() => rmSync(tmp, { recursive: true, force: true }));

test("launcher dry run resolves the app and inherits telemetry by default", () => {
  const out = JSON.parse(run("desktop/launch.mjs", ["--app", fakeApp, "--dry-run"]));
  assert.equal(out.appPath, fakeApp);
  assert.equal(out.telemetry, "(unchanged)");
  assert.deepEqual(out.launchArgs, ["--remote-debugging-pipe"]);
  assert.ok(out.bundlePath.endsWith("t3p-core.js"));
  const kept = JSON.parse(run("desktop/launch.mjs", ["--app", fakeApp, "--dry-run", "--keep-telemetry"]));
  assert.equal(kept.telemetry, "(unchanged)");
  // Run from the source folder, the menu switch can't save anything, so it shows as locked.
  assert.deepEqual(out.telemetryState, { offNow: false, offNextStart: false, lockedBy: "not-installed" });
  assert.equal(kept.telemetryState.lockedBy, "flag");
  const userOff = JSON.parse(execFileSync(process.execPath, [join(root, "desktop/launch.mjs"), "--app", fakeApp, "--dry-run", "--keep-telemetry"], { env: { ...env, T3CODE_TELEMETRY_ENABLED: "off" }, encoding: "utf8" }));
  assert.deepEqual(userOff.telemetryState, { offNow: true, offNextStart: true, lockedBy: "user-setting" });
});

test("launcher injects Plus while splash setup is still waiting for CDP", () => {
  // Run the real launcher in a subprocess with an in-memory DevTools pipe in place of Electron.
  async function runWithSlowSplash() {
    const { default: childProcess } = await import("node:child_process");
    const { EventEmitter } = await import("node:events");
    const { syncBuiltinESMExports } = await import("node:module");
    const { PassThrough } = await import("node:stream");
    const { pathToFileURL } = await import("node:url");

    const child = new EventEmitter();
    const input = new PassThrough();
    const output = new PassThrough();
    child.stdio = [null, null, null, input, output];
    childProcess.spawn = () => child;
    syncBuiltinESMExports();

    const targetInfo = { targetId: "window", type: "page", url: "t3code://app/" };
    const emit = (message) => output.write(JSON.stringify(message) + "\0");
    input.on("data", (chunk) => {
      const { id, method, params, sessionId } = JSON.parse(chunk.toString().slice(0, -1));
      const reply = (result = {}) => emit({ id, result });
      switch (method) {
        case "Target.setAutoAttach":
          emit({ method: "Target.attachedToTarget", params: {
            sessionId: "splash", targetInfo: { ...targetInfo, url: "about:blank" },
          } });
          break; // Leave the early-attachment request unacknowledged.
        case "Target.setDiscoverTargets":
          reply();
          emit({ method: "Target.targetCreated", params: { targetInfo } });
          break;
        case "Target.attachToTarget":
          emit({ method: "Target.attachedToTarget", params: { sessionId: "app", targetInfo } });
          reply({ sessionId: "app" });
          break;
        case "Page.addScriptToEvaluateOnNewDocument":
          if (sessionId === "splash") {
            console.log("Splash registration is pending");
            break; // Leave the optional page script unacknowledged, too.
          }
          reply();
          break;
        case "Runtime.evaluate":
          if (params.awaitPromise) {
            reply({ result: { value: "test-version" } });
            setImmediate(() => child.emit("exit", 0, null));
          } else {
            reply();
          }
          break;
        default:
          reply();
      }
    });

    await import(pathToFileURL(process.argv[1]));
  }

  const output = execFileSync(process.execPath, [
    "--input-type=module", "--eval", `await (${runWithSlowSplash})();`,
    join(root, "desktop/launch.mjs"), "--app", fakeApp,
  ], { env, encoding: "utf8", timeout: 10_000 });
  assert.match(output, /Splash registration is pending[\s\S]*plus test-version active/);
  const log = /Log: (.+)/.exec(output)[1];
  assert.doesNotMatch(readFileSync(log, "utf8"), /timed out/);
});

test("install, run the installed launcher, uninstall", () => {
  run("desktop/install.mjs", ["--app", fakeApp, "--dir", dir, "--shortcuts", shortcuts]);

  const starter = process.platform === "win32" ? "start.ps1" : "start.sh";
  for (const file of ["launch.mjs", "find-app.mjs", "install.mjs", "config.mjs", "quick-launcher.mjs", "browser-sharing.mjs", "splash.mjs", "splash.png", "t3p-core.js", "config.json", "runtime.txt", starter]) {
    assert.ok(existsSync(join(dir, file)), `${file} installed`);
  }
  if (process.platform !== "win32") assert.ok(statSync(join(dir, "start.sh")).mode & 0o100, "start.sh is executable");
  else {
    const ico = readFileSync(join(dir, "icon.ico"));
    assert.deepEqual(ico, readFileSync(join(root, "assets", "icon.ico")));
    assert.equal(ico.readUInt16LE(2), 1, "Windows icon");
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16] || 256);
    for (const size of [16, 32, 48, 256]) assert.ok(sizes.includes(size), `${size}px icon frame`);
  }
  assert.deepEqual(readFileSync(join(dir, "splash.png")), readFileSync(join(root, "assets", "icon.png")));
  assert.equal(readFileSync(join(dir, "runtime.txt"), "utf8"), fakeApp);

  const config = JSON.parse(readFileSync(join(dir, "config.json"), "utf8"));
  assert.equal(config.version, version);
  assert.equal(config.app, fakeApp);
  assert.equal(config.telemetryOff, false);
  assert.equal(config.shortcuts.length, 1);
  const [entry] = config.shortcuts;
  assert.ok(entry.startsWith(shortcuts), "entry created in the requested folder");
  assert.ok(existsSync(entry), `${entry} exists`);
  if (process.platform === "win32") {
    const exe = join(dir, "T3CodePlus.exe");
    assert.equal(readFileSync(exe).toString("ascii", 0, 2), "MZ");
    const ps = join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    const script = [
      "$link = (New-Object -ComObject WScript.Shell).CreateShortcut($env:T3P_TEST_LNK)",
      "$shell = New-Object -ComObject Shell.Application",
      "$item = $shell.Namespace((Split-Path $env:T3P_TEST_LNK)).ParseName((Split-Path -Leaf $env:T3P_TEST_LNK))",
      "@{ target = $link.TargetPath; icon = $link.IconLocation; appId = $item.ExtendedProperty('System.AppUserModel.ID') } | ConvertTo-Json -Compress",
    ].join("; ");
    const link = JSON.parse(execFileSync(ps, ["-NoProfile", "-NonInteractive", "-Command", script], {
      encoding: "utf8",
      env: { ...process.env, T3P_TEST_LNK: entry },
    }));
    assert.deepEqual(link, { target: exe, icon: exe + ",0", appId: "local.t3codeplus.launcher" });
  } else if (process.platform === "darwin") {
    const plist = readFileSync(join(entry, "Contents", "Info.plist"), "utf8");
    assert.match(plist, /<key>CFBundleExecutable<\/key><string>t3p<\/string>/);
    assert.ok(statSync(join(entry, "Contents", "MacOS", "t3p")).mode & 0o100);
  } else if (process.platform === "linux") {
    const desktop = readFileSync(entry, "utf8");
    assert.match(desktop, /^\[Desktop Entry\]/);
    assert.ok(desktop.includes(join(dir, "start.sh")));
  }

  // The installed copy uses its own bundle and the app recorded at install time.
  const dryRun = (...args) => JSON.parse(execFileSync(process.execPath, [join(dir, "launch.mjs"), "--dry-run", ...args], { env, encoding: "utf8" }));
  const out = dryRun();
  assert.equal(out.appPath, fakeApp);
  assert.equal(out.bundlePath, join(dir, "t3p-core.js"));
  assert.equal(out.telemetry, "(unchanged)");
  assert.deepEqual(out.telemetryState, { offNow: false, offNextStart: false, lockedBy: null });

  // Older installs wrote keepTelemetry=false by default. That is insufficient to opt out.
  const configPath = join(dir, "config.json");
  const legacyConfig = { ...config, version: "0.2.2", keepTelemetry: false };
  delete legacyConfig.telemetryOff;
  writeFileSync(configPath, JSON.stringify(legacyConfig));
  assert.equal(dryRun().telemetry, "(unchanged)");
  const reinstall = (...args) => run("desktop/install.mjs", ["--app", fakeApp, "--dir", dir, "--no-shortcuts", ...args]);
  reinstall();
  const upgraded = JSON.parse(readFileSync(configPath, "utf8"));
  assert.equal(upgraded.version, version);
  assert.equal(upgraded.telemetryOff, false);
  assert.deepEqual(upgraded.shortcuts, [entry]);

  // A choice made with the new switch persists across updates.
  const quickLaunchers = [{ id: "tools", label: "Tools", shortcut: "Ctrl+G", openApp: fakeApp }];
  writeFileSync(configPath, JSON.stringify({ ...upgraded, telemetryOff: true, quickLaunchers }));
  reinstall();
  const preserved = JSON.parse(readFileSync(configPath, "utf8"));
  assert.deepEqual(preserved.quickLaunchers, quickLaunchers);

  // --launchers merges entries by id: same id replaces, others are kept.
  const launchersFile = join(tmp, "quick-launchers.json");
  const viewer = { id: "viewer", label: "Viewer", openApp: join(tmp, "missing-viewer.exe") };
  const tools = { id: "tools", label: "Tools 2", shortcut: "Ctrl+G", openApp: fakeApp };
  writeFileSync(launchersFile, JSON.stringify({ quickLaunchers: [tools, viewer] }));
  const merged = reinstall("--launchers", launchersFile);
  assert.match(merged, /quick launcher "viewer" points at .*missing-viewer\.exe/);
  assert.deepEqual(JSON.parse(readFileSync(configPath, "utf8")).quickLaunchers, [tools, viewer]);
  writeFileSync(launchersFile, "[{}]");
  assert.throws(() => reinstall("--launchers", launchersFile), /each with an "id"/);
  writeFileSync(configPath, JSON.stringify({ ...JSON.parse(readFileSync(configPath, "utf8")), quickLaunchers }));
  const optedOut = dryRun();
  assert.equal(optedOut.telemetry, "false");
  assert.equal(optedOut.quickLaunchers, 1);
  assert.deepEqual(optedOut.telemetryState, { offNow: true, offNextStart: true, lockedBy: null });
  const kept = dryRun("--keep-telemetry");
  assert.equal(kept.telemetry, "(unchanged)");
  assert.deepEqual(kept.telemetryState, { offNow: false, offNextStart: false, lockedBy: "flag" });

  reinstall("--keep-telemetry");
  assert.equal(dryRun().telemetry, "(unchanged)");
  const validConfig = readFileSync(configPath, "utf8");
  const malformedConfig = "{ telemetryOff:";
  writeFileSync(configPath, malformedConfig);
  assert.throws(() => reinstall(), /Could not read .* as a JSON object/);
  assert.equal(readFileSync(configPath, "utf8"), malformedConfig);
  writeFileSync(configPath, validConfig);

  run("desktop/install.mjs", ["--uninstall", "--dir", dir]);
  assert.equal(existsSync(dir), false, "install folder removed");
  assert.equal(existsSync(entry), false, "menu entry removed");
  assert.ok(existsSync(fakeApp), "the app itself is untouched");
});

test("install refuses a missing app", () => {
  assert.throws(() => run("desktop/install.mjs", ["--app", join(tmp, "missing"), "--dir", join(tmp, "nope"), "--no-shortcuts"]));
  assert.equal(existsSync(join(tmp, "nope")), false);
});
