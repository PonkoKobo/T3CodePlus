// Release paths mapped to their file names in the installed Plus directory.
export function desktopInstallFiles(platform = process.platform) {
  const scripts = [
    "launch.mjs", "config.mjs", "codex-credits.mjs", "openrouter-credits.mjs",
    "find-app.mjs", "splash.mjs", "quick-launcher.mjs", "browser-sharing.mjs",
    "install.mjs", "install-files.mjs", "update.mjs",
  ];
  const files = new Map(scripts.map((name) => [`desktop/${name}`, name]));
  files.set("dist/t3p-core.js", "t3p-core.js");
  files.set("package.json", "package.json");
  files.set("extension/icon-128.png", "icon.png");
  files.set("assets/icon.png", "splash.png");
  if (platform === "win32") {
    files.set("dist/browser-bridge/T3PlusBrowser.exe", "T3PlusBrowser.exe");
    files.set("desktop/start.ps1", "start.ps1");
    files.set("assets/icon.ico", "icon.ico");
  } else {
    files.set("desktop/start.sh", "start.sh");
  }
  return files;
}
