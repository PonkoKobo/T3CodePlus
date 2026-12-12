import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { inflateRawSync } from "node:zlib";
import { updateConfig } from "./config.mjs";
import { desktopInstallFiles } from "./install-files.mjs";

const execute = promisify(execFile);
const repository = "PonkoKobo/t3codeplus";
const checkInterval = 6 * 60 * 60 * 1000;
const maximumEntrySize = 64 * 1024 * 1024;
const versionPattern = /^(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/;
const invalidArchive = () => new Error("The desktop update ZIP is incomplete or invalid.");

function isNewer(latest, installed) {
  if (!versionPattern.test(latest) || !versionPattern.test(installed)) return false;
  const current = installed.split(".").map(Number);
  for (const [index, part] of latest.split(".").map(Number).entries()) {
    if (part !== current[index]) return part > current[index];
  }
  return false;
}

export function readDesktopUpdate(archive, version, platform = process.platform) {
  if (!versionPattern.test(version)) throw invalidArchive();
  const mapping = desktopInstallFiles(platform);
  const prefix = `T3CodePlus-${version}/`;
  const files = new Map();
  // Release archives use sized deflate entries followed by the central directory.
  let offset = 0;
  while (offset + 30 <= archive.length && archive.readUInt32LE(offset) === 0x04034b50) {
    const compressedSize = archive.readUInt32LE(offset + 18);
    const size = archive.readUInt32LE(offset + 22);
    const nameLength = archive.readUInt16LE(offset + 26);
    const start = offset + 30 + nameLength + archive.readUInt16LE(offset + 28);
    const end = start + compressedSize;
    if (end > archive.length || (archive.readUInt16LE(offset + 6) & ~0x0800) !== 0) throw invalidArchive();
    const name = archive.toString("utf8", offset + 30, offset + 30 + nameLength);
    const destination = name.startsWith(prefix) ? mapping.get(name.slice(prefix.length)) : undefined;
    if (destination) {
      if (files.has(destination) || size > maximumEntrySize) throw invalidArchive();
      const method = archive.readUInt16LE(offset + 8);
      const compressed = archive.subarray(start, end);
      const data = method === 8 ? inflateRawSync(compressed, { maxOutputLength: maximumEntrySize }) : compressed;
      if ((method !== 0 && method !== 8) || data.length !== size) throw invalidArchive();
      files.set(destination, data);
    }
    offset = end;
  }
  if (files.size !== mapping.size || JSON.parse(files.get("package.json"))?.version !== version)
    throw invalidArchive();
  return files;
}

export function applyDesktopUpdate(directory, version, files) {
  const staged = mkdtempSync(join(directory, ".desktop-update-"));
  const replaced = [];
  let cleanup = true;
  try {
    for (const [name, data] of files) {
      writeFileSync(join(staged, name), data, { mode: name === "start.sh" ? 0o755 : 0o644 });
    }
    for (const name of files.keys()) {
      const target = join(directory, name);
      const backup = join(staged, `${name}.previous`);
      let hadPrevious = true;
      try {
        if (!lstatSync(target).isFile()) throw new Error(`Expected an installed Plus file at ${target}.`);
        renameSync(target, backup);
      }
      catch (error) {
        if (error.code !== "ENOENT") throw error;
        hadPrevious = false;
      }
      replaced.push({ target, backup, hadPrevious });
      renameSync(join(staged, name), target);
    }
    updateConfig(join(directory, "config.json"), () => ({ version, installedAt: new Date().toISOString() }));
  } catch (error) {
    try {
      for (const { target, backup, hadPrevious } of replaced.reverse()) {
        if (hadPrevious) renameSync(backup, target);
        else rmSync(target, { force: true });
      }
    } catch {
      cleanup = false;
      throw new Error(`Plus update rollback could not finish. Backup files are in ${staged}.`, { cause: error });
    }
    throw error;
  } finally {
    if (cleanup) rmSync(staged, { recursive: true, force: true });
  }
}

export function createDesktopUpdates(directory, installedVersion, auto, setPreference, log) {
  let checkUntil = 0;
  let latest;
  let ready;
  let check;
  let download;
  const connection = new AbortController();
  async function gh(args) {
    try {
      return (await execute("gh", args, {
        windowsHide: true, timeout: 30000, signal: connection.signal,
        env: { ...process.env, GH_HOST: "github.com", GH_PROMPT_DISABLED: "1" },
      })).stdout.trim();
    } catch (error) {
      if (error.code === "ENOENT") throw new Error("Install GitHub CLI and sign in to check for Plus updates.");
      throw new Error("GitHub release request failed. Check your connection and run gh auth status.");
    }
  }

  const status = () => ({
    auto, installedVersion,
    state: ready ? "ready" : latest ? "available" : "current",
    version: ready?.version ?? latest?.version ?? installedVersion,
  });

  async function downloadRelease(release) {
    const staging = mkdtempSync(join(tmpdir(), "t3p-desktop-download-"));
    try {
      await gh(["release", "download", release.tag, "--repo", repository,
        "--dir", staging, "--pattern", release.asset, "--pattern", "SHA256SUMS.txt"]);
      const checksum = readFileSync(join(staging, "SHA256SUMS.txt"), "utf8").split(/\r?\n/)
        .find((line) => line.slice(64) === `  ${release.asset}`)?.slice(0, 64);
      const archive = readFileSync(join(staging, release.asset));
      if (!checksum || checksum.toLowerCase() !== createHash("sha256").update(archive).digest("hex"))
        throw new Error("The Plus desktop package failed its checksum.");
      return { version: release.version, files: readDesktopUpdate(archive, release.version) };
    } finally {
      rmSync(staging, { recursive: true, force: true });
    }
  }

  async function stage(target, manual = false) {
    if (!latest || target !== latest.version) throw new Error("Check for the latest Plus update first.");
    if (!ready || ready.version !== target) {
      const release = latest;
      while (download && download.version !== target) await download.promise.catch(() => {});
      if (!download) {
        download = { version: target, promise: downloadRelease(release).finally(() => { download = undefined; }) };
      }
      const result = await download.promise;
      if (latest?.version === target && (manual || auto)) ready = result;
    }
    return status();
  }

  async function refresh(force = false) {
    if (force || Date.now() >= checkUntil) {
      check ??= (async () => {
        const { tag_name: tag, assets } = JSON.parse(await gh(["api", `repos/${repository}/releases/latest`,
          "--jq", "{tag_name, assets: [.assets[].name]}"]));
        const version = typeof tag === "string" && tag.startsWith("v") ? tag.slice(1) : "";
        if (!versionPattern.test(version)) throw new Error("GitHub did not return a stable Plus version.");
        const asset = `T3CodePlus-${version}.zip`;
        latest = isNewer(version, installedVersion) && assets.includes(asset) && assets.includes("SHA256SUMS.txt")
          ? { version, tag, asset }
          : undefined;
        checkUntil = Date.now() + checkInterval;
      })().finally(() => { check = undefined; });
      await check;
    }
    if (auto && latest) await stage(latest.version);
    return status();
  }

  return {
    refresh,
    stage: (target) => stage(target, true),
    async setAuto(enabled) {
      setPreference(enabled);
      auto = enabled;
      if (auto) return refresh();
      ready = undefined;
      return status();
    },
    stop() {
      connection.abort();
      return Promise.allSettled([check, download?.promise]);
    },
    applyReady() {
      if (!ready) return;
      applyDesktopUpdate(directory, ready.version, ready.files);
      log("desktop_update_installed", { version: ready.version });
      ready = undefined;
    },
    get hasReady() { return Boolean(ready); },
  };
}
