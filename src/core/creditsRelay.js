// Lets a remote T3 Code client ask the desktop for its account balances through the project folder,
// the same T3 workspace file channel Project Notes sync uses. The desktop looks the balances up
// locally (opt-in) and writes only the normalized result. Keys and paths never enter the folder.

export const creditsDirectory = ".t3plus-credits";
const ignorePath = creditsDirectory + "/.gitignore";
const ignoreContents = "# T3CodePlus relayed balances\n*\n";
const requestPath = creditsDirectory + "/request.json";
const balancesPath = creditsDirectory + "/balances.json";
const idPattern = /^[a-f0-9]{32}$/;
const requestLifetime = 120_000;
const accountIds = ["codex", "openrouter"];
const kinds = ["spend", "balance", "unlimited", "none", "unreported"];

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
  (byte) => byte.toString(16).padStart(2, "0")).join("");
const finite = (value) => typeof value === "number" && Number.isFinite(value);

function cleanSnapshot(value) {
  if (!value || !kinds.includes(value.kind)) return null;
  if (typeof value.checkedAt !== "string" || !Number.isFinite(Date.parse(value.checkedAt))) return null;
  const snapshot = { kind: value.kind, checkedAt: new Date(value.checkedAt).toISOString() };
  if (value.kind === "spend") {
    if (![value.daily, value.weekly, value.monthly].every(finite)) return null;
    Object.assign(snapshot, { daily: value.daily, weekly: value.weekly, monthly: value.monthly });
  }
  if (value.kind === "balance") {
    const balance = value.balance;
    if (!(finite(balance) || (typeof balance === "string" && /^-?\d{1,20}(?:\.\d{1,12})?$/.test(balance)))) return null;
    snapshot.balance = balance;
  }
  if (Array.isArray(value.windows)) {
    snapshot.windows = value.windows.slice(0, 8)
      .filter((item) => finite(item?.remaining) && Number.isInteger(item?.minutes) && item.minutes > 0)
      .map(({ remaining, minutes }) => ({ remaining, minutes }));
  }
  return snapshot;
}

// Only well-formed balances are shared. Provider errors may contain local details.
export function cleanAccounts(value) {
  const accounts = {};
  for (const id of accountIds) {
    const entry = value?.[id];
    const snapshot = entry?.snapshot ? cleanSnapshot(entry.snapshot) : null;
    if (snapshot) accounts[id] = { snapshot };
    else accounts[id] = { error: "Check this account in Plus on the desktop." };
  }
  return accounts;
}

async function readRequest(workspace, now) {
  const request = await readJson(workspace, requestPath);
  if (request?.version !== 1 || typeof request.id !== "string" || !idPattern.test(request.id) ||
      !Number.isSafeInteger(request.requestedAt) || Math.abs(now - request.requestedAt) > requestLifetime) return null;
  return request;
}

async function readJson(workspace, path) {
  const file = await workspace.read(path);
  if (file.exists === false || file.truncated) return null;
  try { return JSON.parse(file.contents); } catch { return null; }
}

async function ensureIgnore(workspace) {
  const ignore = await workspace.read(ignorePath);
  if (ignore.exists === false) await workspace.write(ignorePath, ignoreContents);
  else if (ignore.truncated || ignore.contents.replaceAll("\r\n", "\n") !== ignoreContents) {
    throw new Error("The project’s credits folder already exists with a different .gitignore.");
  }
}

// Remote side: ask, then wait for the desktop to answer this exact request.
export async function requestRelayedCredits(workspace, {
  timeoutMs = 40_000, pollMs = 1_500, now = Date.now,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  await ensureIgnore(workspace);
  const id = newId();
  const requestedAt = now();
  await workspace.write(requestPath, JSON.stringify({ version: 1, id, requestedAt }));
  const deadline = requestedAt + timeoutMs;
  while (now() < deadline) {
    await sleep(pollMs);
    const answer = await readJson(workspace, balancesPath);
    if (answer?.version !== 1) continue;
    if (answer.answered === id) return cleanAccounts(answer.accounts);
    // Concurrent refreshes share a lookup when another client replaces this request.
    const current = await readRequest(workspace, now());
    if (current?.id === answer.answered && current.requestedAt >= requestedAt) return cleanAccounts(answer.accounts);
  }
  throw new Error("The desktop did not answer. On the desktop, turn on Plus → Account credits → " +
    "Share balances with remote sessions, and keep T3 Code open on this project.");
}

// Desktop side: handle each request once and rate limit lookups across projects.
export async function answerCreditsRequest(workspace, read, state, {
  now = Date.now, minGapMs = 10_000, canShare = () => true,
} = {}) {
  const request = await readRequest(workspace, now());
  if (!request || !canShare()) return false;
  const previous = await readJson(workspace, balancesPath);
  if (previous?.version === 1 && previous.answered === request.id) return false;
  if (state.lastRun !== undefined && now() - state.lastRun < minGapMs) return false;
  await ensureIgnore(workspace);
  if (!canShare()) return false;
  state.lastRun = now();
  let accounts;
  try {
    accounts = cleanAccounts(await read());
  } catch {
    accounts = cleanAccounts();
  }
  const current = await readRequest(workspace, now());
  if (!current || !canShare()) return false;
  await workspace.write(balancesPath, JSON.stringify({
    version: 1, answered: current.id, accounts,
  }));
  return true;
}
