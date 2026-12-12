const controls = Object.fromEntries([...document.querySelectorAll("[id]")].map((node) => [node.id, node]));
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
let current;
let busy = false;
let refreshing = false;
let revision = 0;
const ask = (action, extra = {}) => chrome.runtime.sendMessage({ browserSharing: action, tabId: tab?.id, ...extra });

function render(state) {
  current = state;
  const shared = state.state === "shared";
  controls.status.textContent = state.error ?? ({
    permission: "Allow Plus to connect to its local Windows helper.",
    ready: "Ask an agent in T3 Code to request tab sharing.",
    pending: `${state.requester} wants to share this tab.`,
    shared: `Sharing ${state.origin}`,
    busy: "A different browser tab is already being shared.",
  }[state.state] ?? "Enable Browser sharing in the T3CodePlus menu.");
  controls.permission.hidden = state.state !== "permission";
  controls.share.hidden = state.state !== "pending";
  controls.stop.hidden = !shared && state.state !== "busy";
  controls.approve.hidden = controls.deny.hidden = !shared || !state.click;
  controls.target.hidden = !shared || !state.click;
  controls.target.textContent = state.click?.label ?? "";
}

async function refresh() {
  if (busy || refreshing) return;
  refreshing = true;
  const started = revision;
  try {
    const next = await ask("status");
    if (revision === started) render(next);
  } catch {
    if (revision === started) render({ error:"Reload the Plus extension and reopen this popup." });
  } finally { refreshing = false; }
}

async function perform(operation) {
  if (busy) return;
  revision++;
  busy = true;
  const buttons = [controls.permission, controls.share, controls.stop, controls.approve, controls.deny];
  buttons.forEach(b => { b.disabled = true; });
  controls.feedback.textContent = "Working…";
  try {
    render(await operation());
    controls.feedback.textContent = "";
  } catch {
    controls.feedback.textContent = "Plus couldn’t complete the request. Try again.";
  } finally {
    busy = false;
    buttons.forEach(b => { b.disabled = false; });
  }
}

controls.permission.onclick = () => perform(async () => {
  const allowed = await chrome.permissions.request({ permissions: ["nativeMessaging"] });
  return allowed ? ask("status") : { state: "permission" };
});
controls.share.onclick = () => perform(() => ask("share", { requestId: current.requestId }));
controls.stop.onclick = () => perform(() => ask("stop"));
controls.approve.onclick = () => perform(() => ask("decide", { actionId: current.click.id, decision: "approve" }));
controls.deny.onclick = () => perform(() => ask("decide", { actionId: current.click.id, decision: "deny" }));
controls.copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(chrome.runtime.id);
    controls.feedback.textContent = "Extension ID copied.";
  } catch { controls.feedback.textContent = "Copy this extension ID  " + chrome.runtime.id; }
};
controls.options.onclick = async () => {
  try { await chrome.runtime.openOptionsPage(); }
  catch { controls.feedback.textContent = "Open Plus settings from the browser’s extensions page."; }
};
await refresh();
setInterval(refresh, 900);
