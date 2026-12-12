// Registers the core script on T3 Code addresses the user added (local `t3`, Tailscale, etc.).
// app.t3.codes is covered statically by the manifest.
const api = globalThis.browser ?? globalThis.chrome;
const SCRIPT_ID = "t3p-custom-origins";

// Storage and permission events can arrive together; run reconciliations one at a time.
let queue = Promise.resolve();
function syncRegistration() {
  queue = queue.then(reconcile, reconcile).catch((error) => console.error("[t3p] registration failed", error));
  return queue;
}

async function reconcile() {
  const { origins = [] } = await api.storage.local.get("origins");
  const granted = [];
  for (const pattern of origins) {
    if (await api.permissions.contains({ origins: [pattern] })) granted.push(pattern);
  }
  const updateScriptId = SCRIPT_ID + "-updates";
  const existing = await api.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID, updateScriptId] });
  if (existing.length) await api.scripting.unregisterContentScripts({ ids: existing.map(({ id }) => id) });
  if (granted.length === 0) return;
  await api.scripting.registerContentScripts([
    { id: updateScriptId, matches: granted, js: ["update-status.js"], runAt: "document_start", persistAcrossSessions: true },
    { id: SCRIPT_ID, matches: granted, js: ["core.js"], runAt: "document_idle", world: "MAIN", persistAcrossSessions: true },
  ]);
}

api.runtime.onInstalled.addListener(() => void syncRegistration());
api.runtime.onStartup.addListener(() => void syncRegistration());
api.storage.onChanged.addListener((changes) => {
  if (changes.origins) void syncRegistration();
});
api.permissions.onRemoved?.addListener(() => void syncRegistration());
api.action.onClicked.addListener(() => api.runtime.openOptionsPage());

const UPDATE_CACHE = "browserUpdateCheck";
const updateVersion = api.runtime.getManifest().version;
const chromiumUpdater = !api.runtime.getManifest().browser_specific_settings?.gecko;
let updateCheck;

async function checkForUpdates(force) {
  const { browserUpdatesEnabled, browserAutoUpdates, [UPDATE_CACHE]: cached } = await api.storage.local.get(
    ["browserUpdatesEnabled", "browserAutoUpdates", UPDATE_CACHE],
  );
  if (!browserUpdatesEnabled ||
      !await api.permissions.contains({ permissions: ["nativeMessaging"] })) return { state: "disconnected" };
  if (updateCheck) return updateCheck;
  if (!force && cached?.installed === updateVersion && cached.until > Date.now()) return cached.result;
  updateCheck = (async () => {
    let result;
    try {
      result = await api.runtime.sendNativeMessage("com.t3codeplus.updates", { op: "check", version: updateVersion });
      if (chromiumUpdater && browserAutoUpdates && result.state === "available") {
        result = await api.runtime.sendNativeMessage("com.t3codeplus.updates", {
          op: "install", version: updateVersion, target: result.version,
        });
      }
    } catch {
      result = { error: "The Plus updater is unavailable. Check its one-time setup and try again." };
    }
    const delay = result.error ? 15 * 60_000 : 6 * 60 * 60_000;
    await api.storage.local.set({ [UPDATE_CACHE]: { installed: updateVersion, until: Date.now() + delay, result } });
    return result;
  })().finally(() => { updateCheck = undefined; });
  return updateCheck;
}

// Account credits reuse the updater's native host, so they need the same one-time connection.
// Each check starts a short-lived Codex/OpenRouter lookup, so overlapping requests share one.
const CREDITS_ERROR = "Could not check credits. Run the updater setup from this Plus release again, then try again.";
let creditCheck;

async function readCredits() {
  const { browserUpdatesEnabled } = await api.storage.local.get("browserUpdatesEnabled");
  if (!browserUpdatesEnabled ||
      !await api.permissions.contains({ permissions: ["nativeMessaging"] })) return { state: "disconnected" };
  if ((await api.storage.local.get("allowBalances")).allowBalances !== true) {
    return { error: "Enable Allow local balance checks in extension Options first." };
  }
  creditCheck ??= (async () => {
    const result = await api.runtime.sendNativeMessage("com.t3codeplus.updates", { op: "credits" });
    return result?.codex && result.openrouter
      ? { accounts: { codex: result.codex, openrouter: result.openrouter } }
      : { error: CREDITS_ERROR };
  })().finally(() => { creditCheck = undefined; });
  return creditCheck;
}

api.runtime.onMessage.addListener((request, sender, respond) => {
  if (request?.type === "t3p-account-credits") {
    void readCredits().then(respond, () => respond({ error: CREDITS_ERROR }));
    return true;
  }
  if (request?.type !== "t3p-check-browser-update") return false;
  const options = sender.url === api.runtime.getURL("options.html");
  void checkForUpdates(options && request.force).then((result) => {
    // The web UI only needs the version and state. Keep local errors in extension Options.
    respond(options ? result : { state: result.state, version: result.version });
  }, () => respond(options ? { error: "Could not check for Plus updates." } : {}));
  return true;
});
