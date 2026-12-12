import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { createInterface } from "node:readline";

export function parseCodexCredits(result) {
  const { rateLimits, rateLimitsByLimitId } = result ?? {};
  const snapshot = rateLimitsByLimitId?.codex ??
    (!rateLimits?.limitId || rateLimits.limitId === "codex" ? rateLimits : null);
  const credits = snapshot?.credits;
  if (credits?.unlimited === true) return { kind: "unlimited" };
  if (typeof credits?.balance === "string" && /^-?\d{1,20}(?:\.\d{1,12})?$/.test(credits.balance)) {
    return { kind: "balance", balance: credits.balance };
  }
  if (credits?.hasCredits === false) return { kind: "none" };
  return { kind: "unreported" };
}

// Ask Codex itself so it can use its normal login (including the OS credential store).
// Only the normalized credit result goes to the renderer.
export function readCodexCredits(command = "codex") {
  return queryCodex(command).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    const local = process.env.LOCALAPPDATA;
    const installed = local && join(local, "Programs", "OpenAI", "Codex", "bin", "codex.exe");
    if (process.platform === "win32" && installed && existsSync(installed)) return queryCodex(installed);
    throw new Error("Install the Codex CLI or add it to the desktop launcher’s PATH.");
  });
}

function queryCodex(command) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    const child = spawn(command, ["app-server", "--listen", "stdio://"], {
      cwd: homedir(),
      env,
      stdio: ["pipe", "pipe", "ignore"],
      windowsHide: true,
    });
    const lines = createInterface({ input: child.stdout });
    const send = (request) => child.stdin.write(`${JSON.stringify(request)}\n`);
    const timer = setTimeout(() => finish(new Error("Codex timed out while checking credits.")), 15_000);
    let finished = false;

    function finish(error, credits) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      lines.close();
      child.stdin.end();
      if (child.exitCode === null && child.signalCode === null) child.kill();
      if (error) reject(error);
      else resolve({ ...credits, checkedAt: new Date().toISOString() });
    }

    child.on("error", (error) => finish(error.code === "ENOENT" ? error : new Error("The Codex CLI could not start.")));
    child.on("close", () => finish(new Error("The Codex CLI closed before reporting credits.")));
    child.stdin.on("error", () => finish(new Error("The Codex CLI connection closed.")));
    lines.on("error", () => finish(new Error("The Codex CLI connection closed.")));
    lines.on("line", (line) => {
      let message;
      try { message = JSON.parse(line); } catch { return; }
      if (message?.id === 1 && message.result) {
        send({ method: "initialized" });
        send({ id: 2, method: "account/rateLimits/read" });
      } else if (message?.id === 2 && message.result) {
        const limits = message.result.rateLimitsByLimitId?.codex ?? message.result.rateLimits;
        const windows = [limits?.primary, limits?.secondary]
          .filter((w) => Number.isFinite(w?.usedPercent) && Number.isFinite(w.windowDurationMins))
          .map((w) => ({ remaining: Math.max(0, 100 - w.usedPercent), minutes: w.windowDurationMins }));
        finish(null, { ...parseCodexCredits(message.result), windows });
      } else if (message?.id === 1 || message?.id === 2) {
        finish(new Error("Codex could not read credits. Check the local Codex sign-in and try again."));
      }
    });
    send({ id: 1, method: "initialize", params: { clientInfo: { name: "t3codeplus", version: "1" } } });
  });
}
