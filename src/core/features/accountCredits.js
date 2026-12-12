import { activeCreditsProjectKey, activeCreditsWorkspace } from "../creditsProject.js";
import { answerCreditsRequest, requestRelayedCredits } from "../creditsRelay.js";
import { askLauncher } from "../launcher.js";

const accounts = [
  { id: "codex", name: "Codex account", snapshot: null, failure: "" },
  { id: "openrouter", name: "OpenRouter account", snapshot: null, failure: "" },
];
let pending = null;
let source = "local";
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "short", timeStyle: "short" });
const usd = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 4 });

function balanceText({ id, snapshot }) {
  switch (snapshot?.kind) {
    case "spend": return `Key spend (UTC) · Today ${usd.format(snapshot.daily)} · Week ${usd.format(snapshot.weekly)} · Month ${usd.format(snapshot.monthly)}`;
    case "balance": return id === "openrouter"
      ? `${usd.format(snapshot.balance)} remaining`
      : `${snapshot.balance} credits remaining`;
    case "unlimited": return "Unlimited credits";
    case "none": return "No credits available";
    case "unreported": return "This account did not report a balance.";
    default: return "Balance has not been checked.";
  }
}

const readDesktopCredits = () => askLauncher({ accountCredits: true }, 22_000);
const shareKey = (project) => `t3p.share-credits.project.v1.${project}`;
const sharingCredits = (project) => activeCreditsProjectKey() === project && localStorage.getItem(shareKey(project)) === "1";

export function appendAccountCredits(section, { browser = false } = {}) {
  const rows = accounts.map((account) => {
    const row = document.createElement("div");
    row.dataset.t3pCreditAccount = account.id;
    const label = document.createElement("p");
    label.textContent = account.name;
    const status = document.createElement("small");
    status.setAttribute("role", "status");
    row.append(label, status);
    section.append(row);
    return { account, status };
  });
  const refresh = document.createElement("button");
  refresh.type = "button";
  refresh.className = "t3p-btn";
  const disclosure = document.createElement("small");
  disclosure.textContent = "Check this device only if you trust this T3 page. Checking asks the local Codex CLI and OpenRouter for usage and balances and returns the results to this page.";
  section.append(disclosure, refresh);
  const project = activeCreditsProjectKey();
  const remote = document.createElement("button");
  remote.type = "button";
  remote.className = "t3p-btn";
  remote.textContent = "Check desktop balances";
  if (browser) {
    section.append(remote);
  } else {
    const label = document.createElement("label");
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.disabled = !project;
    toggle.checked = Boolean(project && sharingCredits(project));
    toggle.addEventListener("change", () => {
      if (activeCreditsProjectKey() === project) localStorage.setItem(shareKey(project), toggle.checked ? "1" : "0");
    });
    label.append(toggle, " Share balances with remote sessions");
    const note = document.createElement("small");
    note.textContent = project
      ? "Anyone with access to this project folder can read the last shared result."
      : "Open a project to enable sharing.";
    section.append(label, note);
  }

  function render() {
    for (const { account, status } of rows) {
      const { snapshot, failure } = account;
      const limits = snapshot?.windows?.map(({ remaining, minutes }) => {
        const period = minutes === 10080 ? "Weekly" : minutes % 60 === 0 ? minutes / 60 + "h" : minutes + "m";
        return period + " · " + remaining + "% left";
      }) ?? [];
      const result = snapshot
        ? `${[balanceText(account), ...limits].join(" · ")} · Checked ${dateFormat.format(new Date(snapshot.checkedAt))}`
        : balanceText(account);
      status.textContent = pending ? "Checking credits…" : failure
        ? `${failure}${snapshot ? ` Last result · ${result}` : ""}`
        : snapshot && browser ? `${source === "desktop" ? "Desktop" : "This device"} · ${result}` : result;
    }
    refresh.disabled = pending !== null;
    refresh.textContent = browser ? "Check this device" : "Check balances";
    remote.disabled = pending !== null;
  }

  function check(read, nextSource) {
    if (pending) return;
    if (source !== nextSource) {
      source = nextSource;
      for (const account of accounts) Object.assign(account, { snapshot: null, failure: "" });
    }
    pending ??= read()
      .then((result) => {
        for (const account of accounts) {
          const { snapshot, error } = result[account.id];
          if (snapshot) account.snapshot = snapshot;
          account.failure = error ?? "";
        }
      })
      .catch((error) => {
        for (const account of accounts) account.failure = error.message;
      })
      .finally(() => { pending = null; });
    pending.then(render);
    render();
  }
  refresh.addEventListener("click", () => check(browser ? askBrowserCredits : readDesktopCredits, "local"));
  remote.addEventListener("click", () => check(async () => {
    const { workspace } = await activeCreditsWorkspace();
    return requestRelayedCredits(workspace);
  }, "desktop"));
  pending?.then(render);
  render();
}

// The browser extension answers from its isolated-world bridge (extension/update-status.js),
// which asks the Plus updater helper on this computer. Only balances come back.
let browserRequest = 0;
export function askBrowserCredits() {
  return new Promise((resolve, reject) => {
    const id = ++browserRequest;
    const finish = (settle, value) => {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      settle(value);
    };
    const receive = (event) => {
      if (event.source !== window || event.origin !== location.origin ||
          event.data?.type !== "t3p-account-credits" || event.data.id !== id) return;
      if (event.data.error) finish(reject, new Error(String(event.data.error)));
      else finish(resolve, event.data.accounts);
    };
    const timer = setTimeout(() => finish(reject, new Error(
      "The Plus extension did not answer. Reload this tab, or update the extension.")), 25_000);
    window.addEventListener("message", receive);
    window.postMessage({ type: "t3p-account-credits-request", id }, location.origin);
  });
}
// Desktop: answer requests only for the active project while sharing is on.
export function startCreditsResponder(read = readDesktopCredits, interval = 5_000) {
  const state = {};
  let stopped = false;
  let busy = false;
  const timer = setInterval(async () => {
    const project = activeCreditsProjectKey();
    if (busy || !project || !sharingCredits(project)) return;
    busy = true;
    try {
      const { workspace } = await activeCreditsWorkspace();
      await answerCreditsRequest(workspace, read, state, { canShare: () => !stopped && sharingCredits(project) });
    } catch {
      // The next tick tries again.
    } finally { busy = false; }
  }, interval);
  return () => { stopped = true; clearInterval(timer); };
}
