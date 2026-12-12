// Expose release status to the Plus menu running in the page's main world.
// This bridge cannot force a check, install a release or pass paths to the updater.
(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  if (!api.runtime.getManifest().optional_permissions?.includes("nativeMessaging")) return;
  let checking = false;
  window.addEventListener("message", async (event) => {
    if (event.source !== window || event.origin !== location.origin ||
        event.data?.type !== "t3p-browser-update-status-request" || checking) return;
    checking = true;
    try {
      const result = await api.runtime.sendMessage({ type: "t3p-check-browser-update" });
      window.postMessage({ type: "t3p-browser-update-status", state: result.state, version: result.version }, location.origin);
    } catch {
      // An extension reload can invalidate this content script until the tab is refreshed.
    } finally { checking = false; }
  });

  // Account credits: only balances come back, never keys or paths, and only after a real click.
  let readingCredits = false;
  window.addEventListener("message", async (event) => {
    if (event.source !== window || event.origin !== location.origin ||
        event.data?.type !== "t3p-account-credits-request" || readingCredits) return;
    const id = event.data.id;
    if (!Number.isSafeInteger(id)) return;
    const reply = (fields) => window.postMessage({ type: "t3p-account-credits", id, ...fields }, location.origin);
    if (navigator.userActivation && !navigator.userActivation.isActive) {
      reply({ error: "Select Check balances again." });
      return;
    }
    readingCredits = true;
    try {
      const result = await api.runtime.sendMessage({ type: "t3p-account-credits" });
      if (result?.accounts) reply({ accounts: result.accounts });
      else reply({
        error: result?.state === "disconnected"
          ? "Open the extension's Options and select Connect updater to check credits."
          : result?.error ?? "Could not check credits.",
      });
    } catch {
      // An extension reload can invalidate this content script until the tab is refreshed.
      reply({ error: "The Plus extension was reloaded. Refresh this tab and try again." });
    } finally { readingCredits = false; }
  });
})();
