const api = globalThis.browser ?? globalThis.chrome;
const list = document.getElementById("list");
const status = document.getElementById("status");

function toPattern(input) {
  const url = new URL(input.includes("://") ? input : `http://${input}`);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Use an http or https address.");
  // Match patterns ignore ports, so one entry covers every port on that host.
  return `${url.protocol}//${url.hostname}/*`;
}

const originInput = document.getElementById("origin");
const form = document.getElementById("add");
let saving = false;
async function changeOrigins(action) {
  if (saving) return;
  saving = true;
  const controls = [...document.querySelectorAll("#add button,#list button")];
  controls.forEach(button => { button.disabled = true; });
  originInput.readOnly = true;
  try {
    await action();
    await render();
    originInput.focus({ preventScroll:true });
  } catch { status.textContent = "Couldn’t update these addresses. Check browser permissions and try again."; }
  finally {
    saving = false;
    controls.forEach(button => { button.disabled = false; });
    originInput.readOnly = false;
  }
}

async function render() {
  const { origins = [] } = await api.storage.local.get("origins");
  list.replaceChildren(
    ...origins.map((pattern) => {
      const li = document.createElement("li");
      const code = document.createElement("code");
      code.textContent = pattern;
      const remove = document.createElement("button");
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${pattern}`);
      remove.addEventListener("click", () => changeOrigins(async () => {
        const latest = (await api.storage.local.get("origins")).origins ?? [];
        await api.storage.local.set({ origins:latest.filter(o => o !== pattern) });
        try {
          await api.permissions.remove({ origins:[pattern] });
          status.textContent = `Removed ${pattern}. Reload that T3 Code tab.`;
        } catch { status.textContent = "Removed the address. Review any remaining site access in browser settings."; }
      }));
      li.append(code, remove);
      return li;
    }),
  );
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  let pattern;
  try {
    pattern = toPattern(document.getElementById("origin").value.trim());
  } catch (error) {
    status.textContent = error.message || "That isn't a valid address.";
    return;
  }
  // Must be called directly from the user's click.
  void changeOrigins(async () => {
    const granted = await api.permissions.request({ origins:[pattern] });
    if (!granted) {
      status.textContent = "Permission was not granted. Plus can’t run there.";
      return;
    }
    const { origins = [] } = await api.storage.local.get("origins");
    if (!origins.includes(pattern)) await api.storage.local.set({ origins:[...origins,pattern] });
    status.textContent = origins.includes(pattern) ? `Already added ${pattern}.` : `Added ${pattern}. Reload that T3 Code tab.`;
    originInput.value = "";
  });
});

void render().catch(() => { status.textContent = "Couldn’t load saved addresses."; });

const manifest = api.runtime.getManifest();
document.getElementById("installed-version").textContent = `Installed version ${manifest.version}`;

async function startUpdater() {
  if (!manifest.optional_permissions?.includes("nativeMessaging") ||
      (await api.runtime.getPlatformInfo()).os !== "win") return;

  const updater = document.getElementById("updater");
  const message = document.getElementById("update-status");
  const balances = document.getElementById("allow-balances");
  balances.checked = (await api.storage.local.get("allowBalances")).allowBalances === true;
  balances.onchange = async () => {
    balances.disabled = true;
    try { await api.storage.local.set({ allowBalances: balances.checked }); }
    catch { balances.checked = !balances.checked; }
    finally { balances.disabled = false; }
  };
  const connect = document.getElementById("connect-updates");
  const check = document.getElementById("check-updates");
  const install = document.getElementById("install-update");
  const signedLink = document.getElementById("signed-update");
  const autoSetting = document.getElementById("auto-update-setting");
  const autoUpdates = document.getElementById("auto-updates");
  const isFirefox = Boolean(manifest.browser_specific_settings?.gecko);
  autoUpdates.checked = (await api.storage.local.get("browserAutoUpdates")).browserAutoUpdates === true;
  let state = { state: "disconnected" };
  const setBusy = (busy) => { connect.disabled = check.disabled = install.disabled = autoUpdates.disabled = busy; };

  function show(result) {
    state = result;
    const disconnected = result.state === "disconnected";
    const signedUpdate = isFirefox &&
      result.state === "signed-update" && /^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(result.version);
    message.textContent = result.error ?? ({
      disconnected: "Set up the Windows updater once, then connect it here.",
      available: `Version ${result.version} is available. After installing, refresh your T3 Code tabs.`,
      "signed-update": `Version ${result.version} is available. In Firefox, use Add-ons and themes → Install Add-on From File to install the downloaded XPI.`,
      "awaiting-signature": `Version ${result.version} is on GitHub. The signed Firefox XPI is pending.`,
      current: "Plus is up to date.",
      reload: `Version ${result.version} is ready. Reload the extension, then refresh your T3 Code tabs.`,
    })[result.state] ?? "Could not check for Plus updates.";
    document.getElementById("balance-setting").hidden = disconnected;
    connect.hidden = !disconnected;
    check.hidden = disconnected;
    autoSetting.hidden = isFirefox || disconnected;
    install.hidden = !["available", "reload"].includes(result.state);
    install.textContent = result.state === "reload" ? "Reload extension" : `Install v${result.version}`;
    signedLink.hidden = !signedUpdate;
    if (signedUpdate) {
      signedLink.href = `https://github.com/PonkoKobo/t3codeplus/releases/download/v${result.version}/T3CodePlus-extension-firefox-${result.version}.xpi`;
    } else {
      signedLink.removeAttribute("href");
    }
  }

  async function refresh(force = false) {
    show(await api.runtime.sendMessage({ type: "t3p-check-browser-update", force }));
  }

  async function perform(label, operation) {
    setBusy(true);
    message.textContent = label;
    try { await operation(); }
    catch { show({ error: "Could not connect to the Plus updater. Check setup and try again." }); }
    finally { setBusy(false); }
  }

  connect.onclick = () => void perform("Connecting…", async () => {
    if (!await api.permissions.request({ permissions: ["nativeMessaging"] })) {
      show({ state: "disconnected" });
      return;
    }
    await api.storage.local.set({ browserUpdatesEnabled: true });
    await refresh(true);
  });
  check.onclick = () => void perform("Checking GitHub…", () => refresh(true));
  autoUpdates.onchange = () => void perform("Saving update preference…", async () => {
    await api.storage.local.set({ browserAutoUpdates: autoUpdates.checked });
    await api.storage.local.remove("browserUpdateCheck");
    if (autoUpdates.checked) await refresh(true);
    else show(state);
  });
  install.onclick = () => void perform("Downloading and verifying the update…", async () => {
    const result = state.state === "reload" ? state : await api.runtime.sendNativeMessage("com.t3codeplus.updates", {
      op: "install", version: manifest.version, target: state.version,
    });
    await api.storage.local.remove("browserUpdateCheck");
    if (result.state === "reload") {
      api.runtime.reload();
      return;
    }
    show(result);
  });
  updater.hidden = false;
  await perform("Checking for updates…", refresh);
}

void startUpdater();
