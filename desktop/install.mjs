#!/usr/bin/env node
// Installs T3CodePlus for the desktop app: copies the launcher and plus into a per-user
// folder and adds a "T3CodePlus" entry (Start Menu on Windows, an app in ~/Applications on
// macOS, an applications-menu entry on Linux). T3 Code's own install is never modified.
//
//   install.mjs [--app <path to T3 Code executable>] [--keep-telemetry]
//               [--dir <install folder>] [--shortcuts <folder>] [--no-shortcuts]
//               [--launchers <quick-launchers.json>]
//   install.mjs --uninstall [--dir <install folder>]
//
// The install.cmd / install.sh / install.command wrappers run this with T3 Code's own binary
// as Node, so Node doesn't need to be installed.

import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findApp, installDir, windowsAppId, windowsLauncherName } from "./find-app.mjs";
import { readConfig, updateConfig } from "./config.mjs";
import { desktopInstallFiles } from "./install-files.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const os = platform();
const NAME = "T3CodePlus";

const dir = resolve(option("--dir") ?? installDir());
const iconPng = join(dir, "icon.png");
const say = (message) => console.log(message);
const die = (message) => {
  console.error(`T3CodePlus: ${message}`);
  process.exit(1);
};

function defaultShortcutDir() {
  if (os === "win32") return join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "Microsoft", "Windows", "Start Menu", "Programs");
  if (os === "darwin") return join(homedir(), "Applications");
  return join(process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "applications");
}

const configPath = join(dir, "config.json");
let previous;
try {
  previous = readConfig(configPath);
} catch {
  die(`Could not read ${configPath} as a JSON object. Repair it before continuing.`);
}

if (flag("--uninstall")) {
  const config = previous;
  if (!config) die(`No plus install found in ${dir}.`);
  const browserHelper = join(dir, "T3PlusBrowser.exe");
  if (os === "win32" && existsSync(browserHelper)) {
    try { execFileSync(browserHelper, ["unregister"], { windowsHide: true }); }
    catch { die("Close any active Plus browser share before removing the browser helper."); }
  }
  for (const shortcut of config.shortcuts ?? []) {
    rmSync(shortcut, { recursive: true, force: true });
    say(`Removed ${shortcut}`);
  }
  process.chdir(homedir()); // Windows can't delete the folder we're standing in
  rmSync(dir, { recursive: true, force: true });
  say(`Removed ${dir}\nT3CodePlus is uninstalled. T3 Code itself was not changed.`);
  process.exit(0);
}

// ---- install ----

const appPath = option("--app") ?? (process.env.T3P_APP || undefined) ?? findApp();
if (!appPath || !existsSync(appPath)) die("Couldn't find T3 Code. Install it first, or pass --app <path to the T3 Code executable>.");

// --launchers <file>: quick-launcher entries (an array, or { quickLaunchers: [...] }) merged into
// config.json by id. Entries in the file replace saved entries with the same id; others are kept.
let launchers = [];
const launchersFile = option("--launchers");
if (launchersFile) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(resolve(launchersFile), "utf8"));
  } catch (error) {
    die(`Could not read ${launchersFile} as JSON: ${error.message}`);
  }
  launchers = Array.isArray(parsed) ? parsed : parsed?.quickLaunchers;
  if (!Array.isArray(launchers) || !launchers.every((l) => l && typeof l === "object" && typeof l.id === "string" && l.id)) {
    die(`${launchersFile} must be an array of quick launchers (or { "quickLaunchers": [...] }), each with an "id".`);
  }
  for (const l of launchers) {
    const paths = [l.openApp, Array.isArray(l.listCommand) ? l.listCommand[0] : undefined, Array.isArray(l.launchCommand) ? l.launchCommand[0] : undefined];
    for (const p of new Set(paths.filter((p) => typeof p === "string" && /[\\/]/.test(p)))) {
      if (!existsSync(p)) say(`Warning: quick launcher "${l.id}" points at ${p}, which doesn't exist. Fix the path in ${launchersFile} and reinstall.`);
    }
  }
}

const bundle = [join(root, "dist", "t3p-core.js"), join(here, "t3p-core.js")].find((p) => existsSync(p));
if (!bundle) die("dist/t3p-core.js is missing. Use a release package, or run `npm install` and `npm run build` first.");
const windowsIcon = join(root, "assets", "icon.ico");

let version = "0.0.0";
try {
  version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
} catch {}

mkdirSync(dir, { recursive: true });
const copy = (from, to = from.split(/[\\/]/).pop()) => copyFileSync(from, join(dir, to));
for (const [path, name] of desktopInstallFiles(os)) {
  const source = name === "t3p-core.js" ? bundle : join(root, path);
  if (existsSync(source)) copy(source, name);
}
if (os !== "win32") chmodSync(join(dir, "start.sh"), 0o755);
writeFileSync(join(dir, "runtime.txt"), appPath);

const shortcuts = [];
if (!flag("--no-shortcuts")) {
  const target = resolve(option("--shortcuts") ?? defaultShortcutDir());
  mkdirSync(target, { recursive: true });
  if (os === "win32") shortcuts.push(windowsShortcut(target));
  else if (os === "darwin") shortcuts.push(macApp(target));
  else shortcuts.push(linuxDesktopEntry(target));
}

const config = updateConfig(configPath, (saved) => ({
  version,
  app: appPath,
  // Older installs wrote keepTelemetry=false by default, so it cannot record an explicit opt-out.
  telemetryOff: !flag("--keep-telemetry") && saved.telemetryOff === true,
  // Keep entries from an earlier install that this run didn't recreate, so uninstall finds them.
  shortcuts: [...new Set([...(Array.isArray(saved.shortcuts) ? saved.shortcuts : []).filter((s) => existsSync(s)), ...shortcuts])],
  ...(launchers.length ? {
    quickLaunchers: [
      ...(Array.isArray(saved.quickLaunchers) ? saved.quickLaunchers : []).filter((l) => !launchers.some((n) => n.id === l?.id)),
      ...launchers,
    ],
  } : {}),
  installedAt: new Date().toISOString(),
}));

say(`T3CodePlus ${version} is installed in ${dir}`);
say(`T3 Code: ${appPath}`);
if (launchers.length) say(`Quick launchers: ${launchers.map((l) => l.label || l.id).join(", ")} (from ${launchersFile})`);
for (const s of shortcuts) say(`Start it from: ${s}`);
say(
  config.telemetryOff
    ? "Telemetry: off for T3 Code started this way."
    : "Telemetry: uses your T3 Code setting. To turn it off, open Plus > Privacy.",
);
say("Quit T3 Code before starting it from the T3CodePlus entry; the app only runs one copy at a time.");

// ---- per-OS entries ----

function windowsShortcut(target) {
  const lnk = join(target, `${NAME}.lnk`);
  const powershell = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  // Values travel in environment variables so paths never need quoting inside the script.
  const script = [
    "$ErrorActionPreference = 'Stop'",
    "$csc = Join-Path ([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'csc.exe'",
    "& $csc /nologo /target:winexe ('/win32icon:' + $env:T3P_ICON) ('/out:' + $env:T3P_EXE) $env:T3P_SOURCE",
    "if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }",
    "$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:T3P_LNK)",
    "$s.TargetPath = $env:T3P_EXE",
    "$s.Arguments = ''",
    "$s.WorkingDirectory = $env:T3P_DIR",
    "$s.IconLocation = $env:T3P_EXE + ',0'",
    "$s.Description = 'T3 Code with the unofficial T3CodePlus add-on'",
    "$s.WindowStyle = 1",
    "$s.Save()",
    "& $env:T3P_SHELL -ShortcutPath $env:T3P_LNK -AppId $env:T3P_APPID",
  ].join("; ");
  execFileSync(powershell, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script], {
    stdio: "inherit",
    env: {
      ...process.env,
      T3P_LNK: lnk,
      T3P_EXE: join(dir, windowsLauncherName),
      T3P_SOURCE: join(here, "windows-launcher.cs"),
      T3P_SHELL: join(here, "windows-shell.ps1"),
      T3P_APPID: windowsAppId,
      T3P_DIR: dir,
      T3P_ICON: join(dir, "icon.ico"),
    },
  });
  return lnk;
}

// Function declarations (hoisted): macApp runs during top-level install code above this point.
function shQuote(s) {
  return `'${s.replaceAll("'", `'\\''`)}'`;
}
function xml(s) {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function macApp(target) {
  const app = join(target, `${NAME}.app`);
  const contents = join(app, "Contents");
  mkdirSync(join(contents, "MacOS"), { recursive: true });
  mkdirSync(join(contents, "Resources"), { recursive: true });
  const exe = join(contents, "MacOS", "t3p");
  writeFileSync(exe, `#!/bin/sh\nexec ${shQuote(join(dir, "start.sh"))} "$@"\n`);
  chmodSync(exe, 0o755);
  if (existsSync(iconPng)) {
    // An .icns holding the 128px PNG as its "ic07" image.
    const png = readFileSync(iconPng);
    const entry = Buffer.alloc(8);
    entry.write("ic07", 0, "ascii");
    entry.writeUInt32BE(8 + png.length, 4);
    const head = Buffer.alloc(8);
    head.write("icns", 0, "ascii");
    head.writeUInt32BE(16 + png.length, 4);
    writeFileSync(join(contents, "Resources", "icon.icns"), Buffer.concat([head, entry, png]));
  }
  writeFileSync(
    join(contents, "Info.plist"),
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>${xml(NAME)}</string>
  <key>CFBundleDisplayName</key><string>${xml(NAME)}</string>
  <key>CFBundleIdentifier</key><string>local.t3codeplus.launcher</string>
  <key>CFBundleExecutable</key><string>t3p</string>
  <key>CFBundleIconFile</key><string>icon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>${xml(version)}</string>
  <key>LSUIElement</key><true/>
</dict>
</plist>
`,
  );
  return app;
}

function linuxDesktopEntry(target) {
  const file = join(target, "t3code-plus.desktop");
  const execQuote = (s) => `"${s.replace(/(["`$\\])/g, "\\$1")}"`;
  writeFileSync(
    file,
    [
      "[Desktop Entry]",
      "Type=Application",
      `Name=${NAME}`,
      "Comment=T3 Code with the unofficial T3CodePlus add-on",
      `Exec=${execQuote(join(dir, "start.sh"))}`,
      ...(existsSync(iconPng) ? [`Icon=${join(dir, "icon.png")}`] : []),
      "Terminal=false",
      "Categories=Development;",
      "",
    ].join("\n"),
  );
  chmodSync(file, 0o755);
  try {
    execFileSync("update-desktop-database", [target], { stdio: "ignore" });
  } catch {}
  return file;
}
