import { startShortcutSync } from "./shortcutSync.js";
import { mountToolPanel } from "./toolPanel.js";
import { compactButton } from "./features/compactButton.js";
import { contextBudget } from "./features/contextBudget.js";
import { effortShortcuts } from "./features/effortShortcuts.js";
import { EFFORT_KEY_RANGE } from "./effortKeys.js";
import { imageAnnotate } from "./features/imageAnnotate.js";
import { arrangeFavorites } from "./features/arrangeFavorites.js";
import { modelSwitcher } from "./features/modelSwitcher.js";
import { projectSwitcher } from "./features/projectSwitcher.js";
import { imageGallery } from "./features/imageGallery.js";
import { projectBoard } from "./features/projectBoard.js";
import { projectColors } from "./features/projectColors.js";
import { threadRepositoryOverflow } from "./features/threadRepositoryOverflow.js";
import { projectThreadMenu } from "./features/projectThreadMenu.js";
import { copyThreadId } from "./features/copyThreadId.js";
import { sidebarProjectOrder } from "./features/sidebarProjectOrder.js";
import { planMode } from "./features/planMode.js";
import { selectionSearch } from "./features/selectionSearch.js";
import { browserSharingSettings } from "./features/browserSharing.js";
import { appendAccountCredits, startCreditsResponder } from "./features/accountCredits.js";
import { quickLauncher, quickLauncherMenuHint } from "./features/quickLauncher.js";
import { createWebUiScale } from "./features/webUiScale.js";
import { closeAllAnnotators } from "./annotate/editor.js";
import { CSS, toast } from "./styles.js";
import { svgIcon } from "./icons.js";
import { askLauncher, hasLauncher } from "./launcher.js";

const VERSION = __T3P_VERSION__;
// null for a clean build of the release tag; otherwise which GitHub release this build follows.
const BUILD = __T3P_BUILD__;
const LABEL = BUILD ? `${VERSION}+dev` : VERSION;
const FEATURES = [compactButton, contextBudget, planMode, imageAnnotate, selectionSearch, effortShortcuts, modelSwitcher, projectSwitcher, sidebarProjectOrder, arrangeFavorites, imageGallery, projectBoard, projectColors, projectThreadMenu, copyThreadId, quickLauncher];
const CHECKED_DESKTOP_VERSIONS = ["0.1.12", "0.1.13", "0.1.14", "0.1.15"];
const VERSION_FIXES = [threadRepositoryOverflow];
const DISABLED_KEY = "t3p.disabled-features";
const MENU_COLUMNS = [
  [
    ["Chat & images", [
      [compactButton, "Compact context", "Shift+C", "in Thread Details"],
      [contextBudget, "Context budget guard", null, "Ask to compact before sending past a token budget"],
      [planMode, "Plan and Build modes", null, "In the Codex and Claude composer"],
      [imageAnnotate, "Annotate images and video frames", "Shift+A", "in the media viewer or focused video"],
      [imageGallery, "Project image gallery"],
      [selectionSearch, "Search selected text in browser", null, "Right-click highlighted text"],
    ]],
    ["Models & effort", [
      [effortShortcuts, "Reasoning effort shortcuts", `Alt/Option + ${EFFORT_KEY_RANGE}`, "Hold or scroll for levels"],
      [modelSwitcher, "Favorite model switcher", "Ctrl+Alt", "Hold to choose · 1–9 for favorites"],
      [arrangeFavorites, "Arrange Favorites"],
    ]],
    ["Account credits"],
  ],
  [
    ["Projects & sidebar", [
      [projectSwitcher, "Project switcher", "Ctrl+Shift", "Hold to choose · 1–9 pinned · N no project"],
      [projectBoard, "Project board & Notes", "Ctrl+`", "Toggle Notes"],
      [sidebarProjectOrder, "Match sidebar order to pinned shortcuts"],
      [projectColors, "Colour project names by icon"],
      [projectThreadMenu, "Project Show more / Show less", null, "In the sidebar"],
      [copyThreadId, "Copy thread ID", null, "Beside Snooze on sidebar threads"],
      [quickLauncher, "Quick launcher menus", () => quickLauncherMenuHint()],
    ]],
    ["Thread Details", [[threadRepositoryOverflow, "Repository organizer & expansion"]]],
    ["Privacy"],
  ],
];

function menuSection(title) {
  const section = document.createElement("section");
  section.className = "t3p-menu-section";
  const heading = document.createElement("h2");
  heading.className = "t3p-menu-subheading";
  heading.textContent = title;
  section.append(heading);
  return section;
}

/** Features switched off in the plus menu, kept per browser or desktop profile. */
function readDisabled() {
  try {
    const value = JSON.parse(localStorage.getItem(DISABLED_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function writeDisabled(ids) {
  try {
    localStorage.setItem(DISABLED_KEY, JSON.stringify([...ids]));
    return true;
  } catch {
    return false;
  }
}

/** e.g. "Development build 7c96ed3, 3 commits after v0.1.1 with local changes." */
function buildNote({ tag, ahead, commit, dirty, untagged }) {
  const after = ahead ? `${ahead} commit${ahead === 1 ? "" : "s"} after v${tag}` : `v${tag}`;
  const note = `Development build ${commit}, ${after}${dirty ? " with local changes" : ""}.`;
  return untagged ? `${note} ${VERSION} isn't released on GitHub yet.` : note;
}

function boot(surface, hostVersion, paused = false) {
  if (window.__t3p) return;
  // __T3P_DISABLED__ (set by whoever loads the bundle) can't be switched back on from the menu.
  const forced = new Set(window.__T3P_DISABLED__ ?? []);
  const available = FEATURES.filter((f) => f.surfaces.includes(surface));
  for (const fix of VERSION_FIXES) {
    if (surface === "desktop" && fix.hostVersions.includes(hostVersion)) available.push(fix);
  }
  if (paused) for (const feature of available) forced.add(feature.id);
  const disabled = new Set(readDisabled());
  const active = new Set(available.filter((f) => !forced.has(f.id) && !disabled.has(f.id)));
  const health = Object.fromEntries(available.map((f) => [f.id, active.has(f) ? "idle" : "off"]));

  const style = document.createElement("style");
  style.dataset.t3p = LABEL;
  style.textContent = CSS;
  document.head.append(style);
  const webUiScale = surface === "web" ? createWebUiScale() : null;

  let timer = 0;
  let stopped = false;
  let menuButton = null;
  let menu = null;
  const shortcutSync = paused ? null : startShortcutSync(schedule);
  let browserUpdate = { label: "", available: false };
  const requestBrowserUpdate = () => window.postMessage({ type: "t3p-browser-update-status-request" }, location.origin);
  function receiveBrowserUpdate(event) {
    if (event.source !== window || event.origin !== location.origin || event.data?.type !== "t3p-browser-update-status") return;
    const { state, version } = event.data;
    const validVersion = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(version);
    const available = ["available", "reload", "signed-update"].includes(state) && validVersion;
    let label = available
      ? state === "reload"
        ? `Plus v${version} installed · Reload the extension from its Options`
        : `Plus v${version} available · Open the browser extension’s Options to update`
      : state === "current" ? "Plus is up to date" : "";
    if (state === "awaiting-signature" && validVersion)
      label = `Plus v${version} · Signed Firefox update pending`;
    browserUpdate = { label, available };
    menuButton?.toggleAttribute("data-t3p-update-available", available);
    const note = menu?.panel.querySelector("[data-t3p-update-status]");
    if (note) note.textContent = label;
  }

  function setEnabled(id, on) {
    const feature = available.find((f) => f.id === id);
    if (!feature || forced.has(id) || active.has(feature) === on) return false;
    if (on) {
      active.add(feature);
      disabled.delete(id);
      health[id] = "idle";
      schedule();
    } else {
      active.delete(feature);
      disabled.add(id);
      health[id] = "off";
      try {
        feature.stop?.();
      } catch (error) {
        console.warn(`[t3p] ${id} failed to stop`, error);
      }
    }
    if (!writeDisabled(disabled)) toast("Could not save this setting; it lasts until the app reloads.");
    return true;
  }

  function telemetrySection() {
    const section = menuSection("Privacy");
    const row = document.createElement("label");
    row.className = "t3p-menu-row";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("role", "switch");
    input.disabled = true;
    const text = document.createElement("span");
    text.textContent = "Turn off T3 Code telemetry";
    const state = document.createElement("small");
    text.append(state);
    row.append(input, text);
    section.append(row);

    if (!hasLauncher()) {
      state.textContent = window.desktopBridge
        ? "Start T3 Code from the “T3CodePlus” entry to change this here."
        : "Set by the server you're connected to (T3CODE_TELEMETRY_ENABLED). See the T3CodePlus README.";
      return section;
    }
    const show = (s) => {
      input.checked = s.offNextStart;
      input.disabled = Boolean(s.lockedBy);
      const now = s.offNow ? "Telemetry is off." : "Using T3 Code’s telemetry setting.";
      const lock = {
        "user-setting": "Turned off by the launch environment.",
        flag: "Set by the --keep-telemetry launch option.",
        "not-installed": "Install T3CodePlus to change this here.",
      }[s.lockedBy];
      const afterRestart = s.offNextStart
        ? "Telemetry will turn off after restart."
        : "T3 Code’s telemetry setting will apply after restart.";
      state.textContent = lock ? `${now} ${lock}` : s.offNow === s.offNextStart ? now : afterRestart;
    };
    state.textContent = "Checking…";
    askLauncher({ get: true }).then(show, (error) => (state.textContent = error.message));
    input.addEventListener("change", () => {
      const wanted = input.checked;
      input.disabled = true;
      askLauncher({ telemetryOff: wanted }).then(show, (error) => {
        input.checked = !wanted;
        input.disabled = false;
        state.textContent = error.message;
      });
    });
    return section;
  }

  function desktopUpdateSection() {
    const section = menuSection("Plus updates");
    const setting = document.createElement("label");
    setting.className = "t3p-menu-row";
    const auto = document.createElement("input");
    auto.type = "checkbox";
    const label = document.createElement("span");
    label.textContent = "Install updates automatically";
    setting.append(auto, label);
    const note = document.createElement("small");
    note.setAttribute("role", "status");
    const actions = document.createElement("div");
    actions.className = "t3p-update-actions";
    const check = document.createElement("button");
    const install = document.createElement("button");
    for (const button of [check, install]) {
      button.type = "button";
      button.className = "t3p-btn";
    }
    check.textContent = "Check now";
    install.hidden = true;
    actions.append(check, install);
    section.append(setting, note, actions);
    let version;

    async function run(request, message = "Checking GitHub…") {
      auto.disabled = check.disabled = install.disabled = true;
      note.textContent = message;
      try {
        const result = await askLauncher(request, 65000);
        auto.checked = result.auto;
        version = result.version;
        install.hidden = result.state !== "available";
        install.textContent = `Install v${version} on quit`;
        note.textContent = result.error ?? ({
          ready: `Version ${version} is ready. Quit T3 Code, then reopen T3CodePlus.`,
          available: `Version ${version} is available.`,
          current: "Plus is up to date.",
        })[result.state];
      } catch (error) {
        note.textContent = error.message;
      } finally {
        auto.disabled = check.disabled = install.disabled = false;
        menu?.position();
      }
    }
    auto.onchange = () => void run({ desktopUpdate: "setAuto", enabled: auto.checked }, "Saving update preference…");
    check.onclick = () => void run({ desktopUpdate: "check" });
    install.onclick = () => void run({ desktopUpdate: "stage", version }, "Downloading and verifying the update…");
    void run({ desktopUpdate: "status" });
    return section;
  }

  function closeMenu() {
    if (!menu) return;
    menu.resize.disconnect();
    menu.panel.remove();
    menu.button.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", menu.outside, true);
    document.removeEventListener("keydown", menu.escape, true);
    window.removeEventListener("resize", menu.position);
    menu = null;
  }

  function openMenu(button) {
    const panel = document.createElement("div");
    panel.className = "t3p-menu";
    panel.dataset.t3pMenu = "";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Plus");
    const heading = document.createElement("div");
    heading.className = "t3p-menu-heading";
    const name = document.createElement("strong");
    name.append(svgIcon(["M3 6l6 6-6 6","M17 7v10M12 12h10"],"2.7"), "Plus");
    const version = document.createElement("span");
    version.className = "t3p-panel-version";
    version.textContent = LABEL;
    if (BUILD) version.title = buildNote(BUILD);
    const exit = document.createElement("button");
    exit.type = "button";
    exit.title = "Close Plus (Esc)";
    exit.setAttribute("aria-label", "Close Plus");
    exit.setAttribute("aria-keyshortcuts", "Escape");
    exit.append(svgIcon(["M6 6l12 12M18 6 6 18"]));
    exit.addEventListener("click", () => { closeMenu(); button.focus({ preventScroll: true }); });
    heading.append(name, version, exit);
    if (__T3P_EXTENSION__ && surface === "web") {
      const update = document.createElement("small");
      update.className = "t3p-menu-build t3p-update-status";
      update.dataset.t3pUpdateStatus = "";
      update.setAttribute("role", "status");
      update.textContent = browserUpdate.label;
      heading.append(update);
      requestBrowserUpdate();
    }
    if (paused) {
      const note = document.createElement("small");
      note.textContent = "Features paused for this desktop version. Your saved switches are preserved.";
      heading.append(note);
    }
    panel.append(heading);
    const settings = document.createElement("div");
    if (webUiScale) settings.append(webUiScale.control(() => menu?.position()));
    const grid = document.createElement("div");
    grid.className = "t3p-menu-grid";
    for (const groups of MENU_COLUMNS) {
      const column = document.createElement("div");
      column.className = "t3p-menu-column";
      for (const [title, entries] of groups) {
        if (title === "Account credits") {
          const desktopCredits = !__T3P_EXTENSION__ && surface === "desktop" &&
            window.__T3P_ACCOUNT_CREDITS__ === true && hasLauncher();
          const browserCredits = __T3P_EXTENSION__ && surface === "web";
          if (!paused && (desktopCredits || browserCredits)) {
            const section = menuSection(title);
            section.dataset.t3pAccountCredits = "";
            appendAccountCredits(section, { browser: browserCredits });
            column.append(section);
          }
          continue;
        }
        if (!entries) {
          column.append(telemetrySection());
          if (!__T3P_EXTENSION__ && window.__T3P_DESKTOP_UPDATES__ === true && hasLauncher())
            column.append(desktopUpdateSection());
          const sharing = paused ? null : browserSharingSettings();
          if (sharing) column.append(sharing);
          continue;
        }
        const visible = entries.filter(([feature]) => available.includes(feature));
        if (!visible.length) continue;
        const section = menuSection(title);
        for (const entry of visible) appendFeature(section, ...entry);
        column.append(section);
      }
      grid.append(column);
    }
    settings.append(grid);
    if (shortcutSync) settings.append(shortcutSync.settings());
    const controls = mountToolPanel({
      panel, settings, trigger:button, dismiss:closeMenu, surface, paused,
      enabled: id => [...active].some(feature => feature.id === id),
    });

    function appendFeature(section, feature, label, shortcut, hint) {
      if (typeof shortcut === "function") ({ shortcut, hint } = shortcut());
      const row = document.createElement("label");
      row.className = "t3p-menu-row";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("role", "switch");
      input.checked = active.has(feature);
      input.disabled = forced.has(feature.id);
      const text = document.createElement("span");
      text.textContent = label;
      if (shortcut || hint) {
        const detail = document.createElement("small");
        if (shortcut) {
          const key = document.createElement("kbd");
          key.textContent = shortcut;
          detail.append(key);
        }
        if (hint) detail.append(shortcut ? ` ${hint}` : hint);
        text.append(detail);
      }
      const state = document.createElement("small");
      const refresh = () => {
        state.textContent = paused ? "" : forced.has(feature.id) ? "Off (set by the loader)" : health[feature.id] === "broken" ? "Paused after an error" : "";
      };
      refresh();
      text.append(state);
      const item = document.createElement("div");
      item.dataset.searchItem = "";
      const options = document.createElement("div");
      function updateOptions() {
        if (!feature.settings) return;
        options.replaceChildren();
        if (active.has(feature)) options.append(feature.settings({ dismiss: closeMenu, trigger: button }));
      }
      input.addEventListener("change", () => {
        setEnabled(feature.id, input.checked);
        input.checked = active.has(feature);
        refresh();
        updateOptions();
      });
      input.dataset.t3pFeature = feature.id;
      row.append(input, text);
      item.append(row, options);
      section.append(item);
      updateOptions();
    }
    document.body.append(panel);
    const position = () => {
      const box = button.getBoundingClientRect();
      const maxRight = Math.max(8, window.innerWidth - panel.offsetWidth - 8);
      const top = Math.round(box.bottom + 6);
      panel.style.top = `${top}px`;
      panel.style.maxHeight = `calc(100dvh - ${top + 10}px)`;
      panel.style.right = `${Math.min(maxRight, Math.max(8, Math.round(window.innerWidth - box.right)))}px`;
    };
    position();
    button.setAttribute("aria-expanded", "true");
    const outside = (event) => {
      if (!panel.contains(event.target) && !button.contains(event.target)) closeMenu();
    };
    const escape = (event) => {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      if (controls.back()) return;
      closeMenu();
      button.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    window.addEventListener("resize", position);
    const resize = new ResizeObserver(position);
    resize.observe(panel);
    resize.observe(button);
    menu = { panel, button, outside, escape, position, resize };
    controls.search.focus({ preventScroll: true });
  }

  function toggleMenu(button) {
    const wasOpen = menu?.button === button;
    closeMenu();
    if (!wasOpen) openMenu(button);
  }

  function syncMenuButton() {
    const slots = [...document.querySelectorAll("[data-workspace-titlebar-controls]")]
      .filter((slot) => slot.getClientRects().length > 0 && !slot.closest("[inert]"));
    // In split view, keep Plus beside Thread Details in the chat column.
    const chatControls = slots.find((slot) => slot.matches(
      "[data-chat-header] > [data-workspace-titlebar-controls]:has([data-thread-panel-toggle]):not(:has([data-right-panel-toggle]))",
    ));
    const controls = chatControls ?? slots.find((slot) => slot.querySelector("[data-right-panel-toggle]")) ?? slots[0];
    const target = controls ?? (paused ? document.body : null);
    if (target && menuButton?.parentElement === target) return;
    closeMenu();
    if (!target) {
      menuButton?.remove();
      return;
    }
    if (!menuButton) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "t3p-loaded";
      button.dataset.t3pLoaded = "";
      button.title = paused ? "Plus features are disabled for this session" : `Plus ${LABEL} · Tools, shortcuts and settings`;
      button.setAttribute("aria-label", paused ? "Plus disabled" : "Plus");
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-expanded", "false");
      const label = document.createElement("span");
      label.textContent = paused ? "Plus disabled" : "Plus";
      button.append(svgIcon(["M3 6l6 6-6 6","M17 7v10M12 12h10"],"2.7"), label);
      button.addEventListener("click", () => toggleMenu(button));
      if (__T3P_EXTENSION__ && surface === "web" && browserUpdate.available)
        button.setAttribute("data-t3p-update-available", "");
      menuButton = button;
    }
    menuButton.toggleAttribute("data-t3p-status-fallback", !controls);
    target.prepend(menuButton);
  }

  const sync = () => {
    timer = 0;
    if (stopped) return;
    syncMenuButton();
    for (const feature of active) {
      try {
        health[feature.id] = feature.sync();
      } catch (error) {
        // A changed upstream layout disables just this feature; the app keeps working.
        active.delete(feature);
        try { feature.stop?.(); } catch {}
        health[feature.id] = "broken";
        console.warn(`[t3p] ${feature.id} failed`, error);
      }
    }
  };
  function schedule() {
    if (timer || stopped) return;
    // A timer rather than requestAnimationFrame: rAF never fires in background tabs/windows.
    timer = setTimeout(sync, 50);
  }

  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "aria-busy", "aria-pressed", "data-state", "aria-current", "aria-expanded", "inert"] });
  for (const feature of paused ? [] : available) {
    try {
      feature.init?.({ resync: schedule, surface });
    } catch (error) {
      active.delete(feature);
      health[feature.id] = "broken";
      console.warn(`[t3p] ${feature.id} failed to start`, error);
    }
  }
  schedule();
  const stopCreditsResponder = !paused && !__T3P_EXTENSION__ && surface === "desktop" &&
    window.__T3P_ACCOUNT_CREDITS__ === true && hasLauncher() ? startCreditsResponder() : undefined;
  if (__T3P_EXTENSION__ && surface === "web") {
    window.addEventListener("message", receiveBrowserUpdate);
    requestBrowserUpdate();
  }

  window.__t3p = {
    version: VERSION,
    build: BUILD,
    surface,
    get features() { return available.map((f) => ({ id: f.id, title: f.title })); },
    enabled: () => available.filter((f) => active.has(f)).map((f) => f.id),
    health: () => ({ ...health }),
    setEnabled,
    stop() {
      stopped = true;
      observer.disconnect();
      clearTimeout(timer);
      stopCreditsResponder?.();
      shortcutSync?.stop();
      closeMenu();
      if (__T3P_EXTENSION__ && surface === "web") window.removeEventListener("message", receiveBrowserUpdate);
      webUiScale?.stop();
      closeAllAnnotators();
      for (const feature of active) feature.stop?.();
      document.querySelectorAll("[data-t3p-loaded],[data-t3p-compact],[data-t3p-annotate],[data-t3p-carousel],style[data-t3p]").forEach((el) => el.remove());
      document.querySelectorAll("[data-t3p-thread-hidden]").forEach((el) => el.removeAttribute("data-t3p-thread-hidden"));
      delete window.__t3p;
    },
  };

  if (paused) toast("Plus is disabled for this session. You can keep using T3 Code.", 7000);
  console.info(`[t3p] T3CodePlus ${LABEL}${BUILD ? ` (${buildNote(BUILD)})` : ""} (unofficial add-on) active on ${surface}`);
}

// Only run inside a T3 Code client; the content script and desktop injector may see other pages.
function looksLikeT3() {
  if (window.top !== window) return false; // never inside frames the app embeds
  return !!document.querySelector("#root") || location.protocol === "t3code:";
}

async function compatibilityChoice(version) {
  let choice;
  const key = `t3p.compatibility.${VERSION}.${version || "unknown"}`;
  try { choice = sessionStorage.getItem(key); } catch {}
  if (choice !== "paused" && choice !== "try") {
    const prompt = document.createElement("aside");
    prompt.className = "t3p-compatibility";
    prompt.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:2147483647;max-width:min(360px,90vw);padding:16px;border-radius:8px;background:Canvas;color:CanvasText;box-shadow:0 2px 14px #0005;font:14px system-ui";
    prompt.setAttribute("aria-label", "Plus compatibility");
    const message = document.createElement("p");
    message.textContent = `Plus has not checked T3 Code ${version || "(version unknown)"}. You can keep working with features paused, or try your usual features for this session.`;
    prompt.append(message);
    choice = await new Promise(resolve => {
      for (const [label, value] of [["Continue with features paused", "paused"], ["Try my features", "try"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.style.cssText = "margin:4px;padding:4px 8px;border:1px solid currentColor;border-radius:4px";
        button.addEventListener("click", () => resolve(value));
        prompt.append(button);
      }
      document.body.append(prompt);
    });
    prompt.remove();
    try { sessionStorage.setItem(key, choice); } catch {}
  }
  return choice;
}

async function start() {
  if (!looksLikeT3() || window.__t3p || window.__t3pStarting) return;
  if (!window.desktopBridge && !/^t3code(-dev)?:$/.test(location.protocol)) return boot("web");
  window.__t3pStarting = true;
  let timeout;
  try {
    const state = await Promise.race([
      Promise.resolve().then(() => window.desktopBridge?.getUpdateState?.()).catch(() => null),
      new Promise(resolve => { timeout = setTimeout(() => resolve(null), 2500); }),
    ]);
    const version = state?.currentVersion;
    if (CHECKED_DESKTOP_VERSIONS.includes(version)) return boot("desktop", version);
    const choice = await compatibilityChoice(version);
    boot("desktop", version, choice === "paused");
  } finally {
    clearTimeout(timeout);
    delete window.__t3pStarting;
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}
