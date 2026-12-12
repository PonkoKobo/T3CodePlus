import { findComposer } from "./composer.js";
import { galleryGroups } from "./features/imageGallery.js";
import { loadBoardProjects } from "./projectBoardProjects.js";
import {
  applyProjectOrder, exchangeOrders, favoriteOrderKey, keepPinOrder, orderedTokens, orderEvents, orderToken,
  projectOrderKey, projectTokens, shortcutDirectory,
} from "./shortcutOrders.js";

const bindingKey = "t3p.shortcut-sync.v1";
const deviceKey = bindingKey + ".device";
const pendingKey = (writer, key) => bindingKey + ":" + writer + ":" + key;
const clientId = () => crypto.randomUUID().replaceAll("-", "");

function loadBinding() {
  try {
    const config = JSON.parse(localStorage.getItem(bindingKey));
    if (typeof config?.projectId === "string" && typeof config.environmentId === "string" &&
        typeof config.title === "string" && /^[a-f0-9]{32}$/.test(config.writer)) return config;
  } catch { /* Unavailable storage never enables sync. */ }
  return null;
}

function localOrder(key) {
  const list = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(list) || list.some(id => typeof id !== "string")) throw new Error("Invalid local order.");
  return list;
}

function preferenceAdapter(config, tokens, resync) {
  const { writer, environmentId } = config;
  const favoritesKey = favoriteOrderKey(environmentId);
  const pending = key => localStorage.getItem(pendingKey(writer, key));
  return {
    readLocal() {
      return {
        orders:{ favorites:localOrder(favoritesKey), projects:orderedTokens(localOrder(projectOrderKey), tokens) },
        pending:{ favorites:pending("favorites"), projects:pending("projects") },
      };
    },
    apply({favorites,projects}) {
      const update = (key, value) => {
        const encoded = JSON.stringify(value);
        if (encoded === localStorage.getItem(key)) return;
        localStorage.setItem(key, encoded);
        resync();
      };
      if (favorites) update(favoritesKey, favorites);
      if (projects) {
        keepPinOrder(tokens,projects);
        const local = localOrder(projectOrderKey);
        if (local.length) update(projectOrderKey,applyProjectOrder(local,projects,tokens));
      }
    },
    acknowledge(sent) {
      for (const [key,stamp] of Object.entries(sent)) {
        if (pending(key) === stamp) localStorage.removeItem(pendingKey(writer,key));
      }
    },
  };
}

export function startShortcutSync(resync) {
  if (!window.addEventListener || !document.addEventListener) return null;
  const events = orderEvents();
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let binding = loadBinding();
  let timer, busy = false, again = false, status = "", error = false;
  let view;
  function update(message, failed = false) {
    status = message;
    error = failed;
    view?.();
  }
  function schedule(delay = 300) {
    clearTimeout(timer);
    if (!binding || signal.aborted || document.hidden) return;
    timer = setTimeout(sync, delay);
  }
  async function sync() {
    if (!binding || signal.aborted) return;
    if (busy) { again = true; return; }
    busy = true;
    const config = binding;
    const { environmentId, projectId, writer } = config;
    const active = () => !signal.aborted && binding === config && loadBinding()?.writer === writer;
    async function exchange() {
      if (!active()) return;
      const board = await loadBoardProjects();
      const project = board.getProjects().find(p => p.environmentId === environmentId && p.id === projectId);
      if (!active()) return;
      if (!project) return update("Waiting for this project to reconnect. Your local order is safe.", true);
      const scope = await orderToken([environmentId,projectId]);
      const groups = [...board.shortcutGroups(), ...galleryGroups()];
      const tokens = await projectTokens(groups, environmentId, scope);
      if (!active()) return;
      const adapter = preferenceAdapter(config, tokens, resync);
      await exchangeOrders(board.workspace(project), { scope, writer, active, ...adapter });
      if (!active()) return;
      if (adapter.readLocal().pending.projects && !tokens.size) {
        return update("Open the pinned projects in the sidebar to finish syncing.", true);
      }
      update("Synced at " + new Date().toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}));
    }
    try {
      update("Syncing…");
      if (navigator.locks) await navigator.locks.request(bindingKey, { signal }, exchange);
      else await exchange();
    } catch (cause) {
      if (active()) {
        const message = /^A different \.gitignore|^A shortcut file|^Too many devices|^The shortcut|^This order/.test(cause?.message)
          ? cause.message : "Sync unavailable. Your local order is saved. Check the project connection and try again.";
        update(message, true);
      }
    } finally {
      busy = false;
      view?.();
      schedule(again ? 100 : 30000);
      again = false;
    }
  }

  function setBinding(value) {
    keepPinOrder();
    binding = value;
    update("");
    schedule(0);
  }
  events.addEventListener("changed", e => {
    if (!binding) return;
    const key = e.detail === projectOrderKey ? "projects" : e.detail === favoriteOrderKey(binding.environmentId) ? "favorites" : null;
    if (!key) return;
    if (key === "projects") keepPinOrder();
    try {
      localStorage.setItem(pendingKey(binding.writer,key), clientId());
      update("Changes waiting to sync");
      schedule();
    } catch { update("Couldn’t queue this change. Check local storage.", true); }
  }, {signal});
  events.addEventListener("inventory", () => schedule(600), {signal});
  window.addEventListener("storage", e => {
    if (!e.key || e.key === bindingKey) setBinding(loadBinding());
    else if (e.key === projectOrderKey || e.key === favoriteOrderKey(binding?.environmentId)) {
      if (e.key === projectOrderKey) keepPinOrder();
      resync();
      schedule();
    }
  }, {signal});
  for (const event of ["focus","online"]) window.addEventListener(event, () => schedule(), {signal});
  document.addEventListener("visibilitychange", () => schedule(), {signal});
  schedule(1000);

  function settings() {
    const section = document.createElement("section");
    section.className = "t3p-menu-section t3p-shortcut-sync";
    section.innerHTML = `<h3 class="t3p-menu-subheading">Sync shortcut order</h3>
      <p>Share favorite model order and pinned-project numbers. UI preferences and launchers stay on this device.</p>
      <div data-connection></div>
      <div data-setup>
        <p>Choose the same T3 project on both devices. Plus saves model IDs and hashed project IDs in <code>${shortcutDirectory}</code>, ignored by Git. Anyone with access to the folder can read or change the order.</p>
        <select hidden aria-label="Shared project"></select>
      </div>
      <div class="t3p-sync-buttons">
        <button type="button" class="t3p-btn" data-choose>Choose project…</button>
        <button type="button" class="t3p-btn" hidden data-connect>Connect</button>
        <button type="button" class="t3p-btn" hidden data-now>Sync now</button>
        <button type="button" class="t3p-btn" hidden data-disconnect>Disconnect</button>
      </div>
      <div role="status"></div>`;
    const q = selector => section.querySelector(selector);
    const choose = q("[data-choose]"), connect = q("[data-connect]"), select = q("select");
    const manual = q("[data-now]"), disconnect = q("[data-disconnect]");
    const label = q("[data-connection]"), note = q("[role=status]");
    let choices = [];
    view = () => {
      q("[data-setup]").hidden = !!binding;
      choose.hidden = !!binding || !select.hidden;
      connect.hidden = !!binding || select.hidden;
      disconnect.hidden = manual.hidden = !binding;
      manual.disabled = busy;
      label.hidden = !binding;
      label.textContent = binding ? "Connected through " + binding.title : "";
      note.textContent = status;
      note.toggleAttribute("data-error",error);
    };
    choose.onclick = async () => {
      if (!crypto.subtle || typeof crypto.randomUUID !== "function") {
        return update("Open T3 over HTTPS or localhost to sync securely.", true);
      }
      choose.disabled = true;
      try {
        const board = await loadBoardProjects();
        if (!section.isConnected || binding) return;
        const current = findComposer()?.props;
        choices = board.getProjects().filter(p => p.workspaceRoot && p.environmentId && p.id)
          .sort((a,b) => String(a.title).localeCompare(String(b.title)));
        if (!choices.length) return update("Open a non-scratch project first.");
        const names = choices.map(p => p.title || "Project");
        select.replaceChildren(...choices.map((p,i) => {
          const name = names[i];
          const duplicate = names.indexOf(name) !== names.lastIndexOf(name);
          return new Option(duplicate ? name + " · " + p.workspaceRoot + " · " + p.environmentId : name, String(i));
        }));
        const index = choices.findIndex(p => p.id === current?.activeProjectId && p.environmentId === current?.environmentId);
        select.selectedIndex = index < 0 ? 0 : index;
        select.hidden = false;
        update("Existing shared order loads first. Connect to enable automatic sync.");
        select.focus();
      } catch { update("Couldn’t load projects. Check the T3 connection and try again.", true); }
      finally { choose.disabled = false; }
    };
    connect.onclick = () => {
      const project = choices[select.selectedIndex];
      if (binding || !project) return;
      try {
        const savedId = localStorage.getItem(deviceKey);
        const writer = /^[a-f0-9]{32}$/.test(savedId) ? savedId : clientId();
        localStorage.setItem(deviceKey,writer);
        const config = { environmentId:project.environmentId, projectId:project.id, title:project.title || "Project", writer };
        localStorage.setItem(bindingKey, JSON.stringify(config));
        setBinding(config);
      } catch { update("Couldn’t save this connection on this device.", true); }
    };
    manual.onclick = () => { clearTimeout(timer); void sync(); };
    disconnect.onclick = () => {
      if (!binding) return;
      try {
        localStorage.removeItem(bindingKey);
        for (const key of ["favorites","projects"]) localStorage.removeItem(pendingKey(binding.writer,key));
        select.hidden = true;
        setBinding(null);
        update("Disconnected. Local preferences and shared files are unchanged.");
        choose.focus({preventScroll:true});
      } catch { update("Couldn’t disconnect. Check local storage.", true); }
    };
    view();
    return section;
  }
  return {
    settings,
    stop() {
      clearTimeout(timer);
      lifetime.abort();
      keepPinOrder();
      view = null;
    },
  };
}
