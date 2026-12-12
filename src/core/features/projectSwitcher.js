import { cancelRowDrag, dragRows } from "../reorderRows.js";
import { galleryGroups } from "./imageGallery.js";
import { findComposer } from "../composer.js";
import { changedOrder, projectListChanged, syncedPinOrder, projectOrderKey as ORDER_KEY } from "../shortcutOrders.js";
import { shortcutBlocked, switchWheelAllowed, wheelStep } from "../interactions.js";
import { aimSwitcher, applyAim, createSwitcher, pageStart, resetAim } from "../switcherView.js";
import { appRoute, cycle, homeHref, isChordKey, isProjectlessShortcut, projectChordHeld, projectSlotFromKey, projectSlots } from "../projectKeys.js";
import { findPropsUp } from "../react.js";
import { sleep, waitFor } from "../pickerDriver.js";
import { placeFavorite } from "../favoriteOrder.js";
import { toast } from "../styles.js";

// Ctrl+Shift+1-9 opens a new thread in a pinned project. Holding Ctrl+Shift shows the project switcher.
// A new thread's draft screen has a project picker ("What should we work on?"). The plus
// goes to a draft (the "/" route, which reuses the current draft) when none is shown, opens that
// picker unseen to read the projects and which are pinned, and picks one through the picker's own
// onValueChange, so upstream decides how the draft moves to that project.

const HOLD_MS = 400;
const TRIGGER = "[data-draft-project-trigger]";
const ADD_PROJECT = "add-project"; // upstream's "Add project" row
const CACHE_KEY = "t3p.project-list";
const SILENT = "t3pProjectSilent";

const comboboxOf = (trigger) =>
  findPropsUp(trigger, (p) => typeof p.onValueChange === "function" && typeof p.onOpenChange === "function" && Array.isArray(p.items), 40);

function readJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null");
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** The order to number pinned projects by, and the projects last read (shown before a fresh read). */
const savedOrder = () => {
  const value = readJson(ORDER_KEY, []);
  return Array.isArray(value) ? value.filter((k) => typeof k === "string") : [];
};
const cachedProjects = () => {
  const value = readJson(CACHE_KEY, null);
  return Array.isArray(value) ? value.filter((p) => p && typeof p.key === "string" && typeof p.name === "string") : null;
};

/** Pinned projects numbered in the saved order (shared with the sidebar order); saves the order if it changed. */
export function numbered(projects) {
  const saved = savedOrder();
  let result = projectSlots(saved, projects);
  const synced = syncedPinOrder(result.order);
  if (synced !== result.order) result = projectSlots(synced,projects);
  if (JSON.stringify(result.order) !== JSON.stringify(saved) && writeJson(ORDER_KEY, result.order)) {
    projectListChanged();
  }
  return result;
}

/** Move a pinned project among the projects available here, preserving disconnected projects' slots. */
export function reorderPinnedProject(keys, key, target) {
  const order = savedOrder();
  const next = placeFavorite(order, new Set(keys), key, target);
  if (next === order) return false;
  if (writeJson(ORDER_KEY, next)) {
    changedOrder(ORDER_KEY);
    return true;
  }
  toast("Could not save the pinned project order.");
  return false;
}

/** A picker row's project: { key, name, pinned }, or null for "Add project" and unknown rows. */
function readRow(option) {
  const item = findPropsUp(option, (p) => p.value && typeof p.value.value === "string" && typeof p.value.label === "string", 6)?.value;
  if (!item || item.value === ADD_PROJECT) return null;
  // The pin toggle inside the row carries { pinned, onToggle }; rows that can't be pinned have none.
  let pinned = false;
  for (const el of option.querySelectorAll("button, [role='button'], svg")) {
    const props = findPropsUp(el, (p) => typeof p.pinned === "boolean" && typeof p.onToggle === "function", 6);
    if (props) {
      pinned = props.pinned;
      break;
    }
  }
  return { key: item.value, name: item.label, pinned };
}

let busy = false;

// The desktop app routes with the URL hash, the web client with the path.
const hashHistory = () => window.desktopBridge !== undefined;
const route = () => appRoute(location, hashHistory());

/** Shows a draft with the project picker, going to "/" if needed. Returns the trigger or null. */
async function ensureDraft() {
  const trigger = document.querySelector(TRIGGER);
  if (trigger) return trigger;
  if (!route().startsWith("/draft/")) {
    // "/" opens the current new-thread draft (or a fresh one) through the app's own router.
    history.pushState(history.state, "", homeHref(location, hashHistory()));
    dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  }
  await waitFor(() => document.querySelector(TRIGGER), 2500);
  return document.querySelector(TRIGGER);
}

/**
 * Opens the draft's project picker unseen and lists its projects with their pin state.
 * Returns { projects, combobox } or null.
 */
async function readProjects(trigger) {
  const focused = document.activeElement;
  let combobox = comboboxOf(trigger);
  if (!combobox) return null;
  const wasOpen = combobox.open === true;
  if (!wasOpen) {
    document.documentElement.dataset[SILENT] = "";
    combobox.onOpenChange(true);
  }
  try {
    await waitFor(() => document.querySelector('[data-slot="combobox-popup"] [role="option"]'), 800);
    const projects = [];
    for (const option of document.querySelectorAll('[data-slot="combobox-popup"] [role="option"]')) {
      const row = readRow(option);
      if (row) projects.push({ ...row, current: option.getAttribute("aria-selected") === "true" });
    }
    if (!projects.length) {
      // Fall back to the picker's items without pin state (no row rendered yet).
      combobox = comboboxOf(trigger) ?? combobox;
      for (const item of combobox.items) {
        if (item?.value !== ADD_PROJECT) projects.push({ key: item.value, name: item.label, pinned: false, current: combobox.value?.value === item.value });
      }
    }
    writeJson(CACHE_KEY, projects.map(({ key, name, pinned }) => ({ key, name, pinned })));
    return { projects, combobox: comboboxOf(trigger) ?? combobox };
  } finally {
    if (!wasOpen) {
      comboboxOf(trigger)?.onOpenChange(false);
      await waitFor(() => !document.querySelector('[data-slot="combobox-popup"]'), 400);
      delete document.documentElement.dataset[SILENT];
    }
    if (focused?.isConnected && typeof focused.focus === "function") focused.focus({ preventScroll: true });
  }
}

function focusComposer() {
  const editor = document.querySelector('[contenteditable="true"][role="textbox"], [contenteditable="true"]');
  editor?.focus({ preventScroll: true });
}

/** Opens a new thread in pinned project `slot`, or in the project with `key`. Toasts the result. */
async function openProject({ slot, key }) {
  // A pick made while the switcher is still reading the list waits for that read instead of being lost.
  if (busy) await waitFor(() => !busy, 2500);
  if (busy) return;
  busy = true;
  try {
    const trigger = await ensureDraft();
    if (!trigger) {
      toast(route().startsWith("/draft/") ? "Clear this draft's message or start a new thread first" : "Couldn't open a new thread here", 2200);
      return;
    }
    const read = await readProjects(trigger);
    if (!read) return toast("Couldn't read the project list", 2000);
    const { slots, others } = numbered(read.projects);
    const entry = key ? [...slots, ...others].find((p) => p.key === key) : slots.find((p) => p.slot === slot);
    if (!entry) {
      toast(key ? "That project isn't in the list any more" : slots.length ? `No pinned project ${slot}` : "No pinned projects yet. Pin one with 📌 in the project picker.", 2400);
      return;
    }
    const item = read.combobox.items.find((i) => i?.value === entry.key);
    if (item && !entry.current) read.combobox.onValueChange(item);
    await sleep(60);
    focusComposer();
    toast(`New thread in ${entry.name}`, 1600);
  } finally {
    busy = false;
  }
}

// --- Switcher shown while the chord is held -------------------------------------------------------

let holdTimer = 0;
let switcher = null; // { panel, entries, index, moved, pending, token, released }
let token = 0;

function projectEntries(projects) {
  const { slots, others } = numbered(projects);
  // Reuse T3's loaded sidebar icons and Plus's contrast-adjusted colors, without
  // writing URLs or theme values to the project cache or shared shortcut order.
  const visuals = new Map();
  for (const row of document.querySelectorAll('button[data-sidebar-row^="folder:"]')) {
    const name = row.querySelector(":scope > span.truncate");
    const icon = name?.previousElementSibling;
    const image = icon?.matches("img") ? icon : icon?.querySelector("img:not(.hidden)");
    visuals.set(row.dataset.sidebarRow.slice("folder:".length), {
      icon: image?.naturalWidth && image.currentSrc,
      color: name?.dataset.t3pProjectColor,
    });
  }
  return [...slots, ...others].map(entry => ({...entry, ...visuals.get(entry.key)}));
}

function renderSwitcher() {
  if (switcher?.entries) switcher.view.render(switcher.entries, switcher.index, switcher.moved);
}

function previewProject(index) {
  const moved = index >= 0;
  if (!moved) index = switcher.index;
  if (index === switcher.index && switcher.moved === moved) return;
  switcher.index = index;
  switcher.moved = moved;
  renderSwitcher();
}

function changePage(direction) {
  if (!switcher?.entries) return;
  const next = pageStart(switcher.index, switcher.entries.length, direction);
  if (next === switcher.index) return;
  switcher.index = next;
  switcher.moved = !switcher.view.hit;
  renderSwitcher();
}

async function openSwitcher(point) {
  closeSwitcher();
  const view = createSwitcher("projects", { point, preview:previewProject, changePage, select: i => commit(switcher?.entries?.[i]?.key) });
  const mine = ++token;
  const trigger = document.querySelector(TRIGGER);
  // The last list read shows at once; on a draft the picker's value says which project is current.
  const currentKey = trigger ? comboboxOf(trigger)?.value?.value : undefined;
  const props = findComposer()?.props;
  const sidebar = galleryGroups().filter(g => g.projectKey && typeof g.pinned === "boolean").map(g => ({
    key:g.projectKey, name:g.displayName || g.title || "Project", pinned:g.pinned,
    current:g.memberProjectRefs.some(ref => ref.projectId === props?.activeProjectId && ref.environmentId === props?.environmentId),
  }));
  const cached = !trigger && sidebar.length ? sidebar : cachedProjects()?.map(p => ({ ...p, current:p.key === currentKey }));
  const entries = cached ? projectEntries(cached) : null;
  switcher = { view, panel:view.panel, anchor:view.anchor, entries, url: location.href, index: entries?.findIndex(e => e.current) ?? -1,
    moved: false, pending: 0, token: mine };
  renderSwitcher();
  // A fresh read needs a draft's picker; elsewhere the cached list is all there is, and a pick reads again.
  if (!trigger || busy) {
    if (!switcher.entries) switcher.entries = [];
    renderSwitcher();
    applyPending();
    return;
  }
  busy = true;
  let read = null;
  try {
    read = await readProjects(trigger);
  } finally {
    busy = false;
  }
  if (switcher?.token !== mine) return;
  if (switcher.url !== location.href) return closeSwitcher();
  if (read) {
    const highlighted = switcher.moved && switcher.entries?.[switcher.index]?.key;
    switcher.entries = projectEntries(read.projects);
    const selected = switcher.entries.findIndex(e => highlighted ? e.key === highlighted : e.current);
    if (selected < 0) switcher.moved = false;
    switcher.index = selected;
  } else if (!switcher.entries) switcher.entries = [];
  renderSwitcher();
  applyPending();
  if (switcher.motion) applyAim(switcher);
  // The keys were let go while the list loaded, after moving: pick what was moved to.
  if (switcher.released) {
    if (switcher.moved && switcher.entries[switcher.index]) commit(switcher.entries[switcher.index].key);
    else closeSwitcher();
  }
}

function applyPending() {
  if (switcher?.pending) {
    const offset = switcher.pending;
    switcher.pending = 0;
    step(offset);
  }
}

function closeSwitcher() {
  clearTimeout(holdTimer);
  holdTimer = 0;
  switcher?.panel.remove();
  switcher = null;
}

function commit(key) {
  if (!switcher || switcher.url !== location.href) return closeSwitcher();
  closeSwitcher();
  if (key) void openProject({ key });
}

function step(offset) {
  if (switcher && !switcher.entries) {
    switcher.pending += offset;
    return;
  }
  if (!switcher?.entries?.length) return;
  previewProject(cycle(switcher.index < 0 && offset < 0 ? 0 : switcher.index, offset, switcher.entries.length));
}

// --- Numbers and drag order in the project picker ------------------------------------------------
// While the new-thread project picker is open, pinned rows show their Ctrl+Shift number and a grip.
// Dragging a grip changes that number order. Rows are only re-ordered visually (CSS `order`), since
// the list's DOM belongs to the app; arrow keys in the picker still follow the app's own order.

const PICKER_LIST = "data-t3p-project-list";
const SLOT_CLASS = "t3p-project-slot";
let pickerSignature = "";
let dragging = false;
let lastSlots = new Map(); // numbers from the last unfiltered list, kept while searching

function projectPicker() {
  if (document.documentElement.dataset[SILENT] !== undefined) return null;
  for (const popup of document.querySelectorAll('[data-slot="combobox-popup"]')) {
    const search = popup.querySelector('input[aria-label="Search projects"]');
    const list = popup.querySelector('[data-slot="combobox-list"]');
    if (search && list) return { search, list };
  }
  return null;
}

// Pin toggles can update only the existing icon and classes, without mounting a new row.
let watchedList, pinObserver;
function watchPins(list) {
  if (watchedList === list) return;
  pinObserver?.disconnect();
  watchedList = list;
  if (!list) return;
  pinObserver = new MutationObserver(() => {
    if (list.isConnected && listening && !dragging) decoratePicker();
  });
  pinObserver.observe(list, {subtree:true, attributes:true, attributeFilter:["d","class","aria-label","title"]});
}
function clearPicker() {
  watchPins(null);
  for (const el of document.querySelectorAll(`.${SLOT_CLASS}`)) el.remove();
  for (const el of document.querySelectorAll(`[${PICKER_LIST}]`)) el.removeAttribute(PICKER_LIST);
  for (const el of document.querySelectorAll("[data-t3p-slot]")) {
    el.style.order = "";
    el.style.transform = "";
    el.removeAttribute("data-t3p-slot");
    el.removeAttribute("data-t3p-dragging");
  }
}

function decoratePicker() {
  if (dragging) return;
  const picker = projectPicker();
  if (!picker) {
    if (pickerSignature) clearPicker();
    pickerSignature = "";
    return;
  }
  const { list, search } = picker;
  watchPins(list);
  const rows = [];
  for (const option of list.querySelectorAll('[role="option"]')) {
    const row = readRow(option);
    if (row) rows.push({ ...row, option });
  }
  const filtering = search.value.trim().length > 0;
  // Numbering needs the whole list. While searching, keep the saved numbers without changing the order.
  let slotByKey;
  if (filtering) {
    slotByKey = new Map(rows.filter((r) => r.pinned && lastSlots.has(r.key)).map((r) => [r.key, lastSlots.get(r.key)]));
  } else {
    const snapshot = rows.map(({key,name,pinned}) => ({key,name,pinned}));
    if (rows.length && JSON.stringify(snapshot) !== JSON.stringify(cachedProjects())) writeJson(CACHE_KEY,snapshot);
    slotByKey = new Map(numbered(rows).slots.map((s) => [s.key, s.slot]));
    lastSlots = slotByKey;
  }
  const signature = JSON.stringify([filtering, rows.map((r) => [r.key, slotByKey.get(r.key) ?? 0])]);
  const intact = rows.every((r) => !slotByKey.has(r.key) || r.option.querySelector(`:scope > .${SLOT_CLASS}`));
  if (signature === pickerSignature && intact && list.hasAttribute(PICKER_LIST) === !filtering) return;
  pickerSignature = signature;

  list.toggleAttribute(PICKER_LIST, !filtering);
  for (const { key, name, option } of rows) {
    const slot = slotByKey.get(key);
    option.querySelector(`:scope > .${SLOT_CLASS}`)?.remove();
    if (!slot) {
      option.style.order = "";
      option.removeAttribute("data-t3p-slot");
      continue;
    }
    option.dataset.t3pSlot = String(slot);
    option.style.order = filtering ? "" : String(slot - 10000);
    const badge = document.createElement("span");
    badge.className = SLOT_CLASS;
    badge.title = slot <= 9 ? `Ctrl+Shift+${slot}${filtering ? "" : " · drag to reorder"}` : filtering ? "" : "Drag to reorder";
    const grip = document.createElement("span");
    grip.className = "t3p-project-grip";
    grip.textContent = "⠿";
    grip.setAttribute("aria-hidden", "true");
    const number = document.createElement("kbd");
    number.textContent = slot <= 9 ? String(slot) : "·";
    badge.append(grip, number);
    if (!filtering && slotByKey.size > 1) {
      badge.tabIndex = 0;
      badge.setAttribute("role","button");
      badge.setAttribute("aria-label", `Reorder ${name}, position ${slot}`);
      badge.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown");
      badge.title += " · ↑ / ↓ when focused";
      badge.addEventListener("keydown", e => {
        if (!["ArrowUp","ArrowDown"].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        e.stopPropagation();
        const next = slot - 1 + (e.key === "ArrowUp" ? -1 : 1);
        if (reorderPinnedProject([...slotByKey.keys()], key, next)) {
          decoratePicker();
          option.querySelector(".t3p-project-slot")?.focus({preventScroll:true});
        }
      });
    }
    // Keep the row's own select behaviour away from the handle.
    for (const type of ["mousedown", "mouseup", "click", "pointerup"]) {
      badge.addEventListener(type, (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    }
    badge.addEventListener("pointerdown", (e) => {
      if (filtering) {
        e.preventDefault();
        e.stopPropagation();
      } else startProjectDrag(e, option, key, name);
    });
    option.prepend(badge);
  }
}

// Drag by the badge. Rows only slide (CSS transforms) while dragging; the order is saved once, on drop.
function startProjectDrag(event, row, key, name) {
  event.preventDefault();
  event.stopPropagation();
  if (event.button !== 0) return;
  const list = row.parentElement;
  // Pinned rows in their shown (slot) order.
  const rows = [...list.querySelectorAll(":scope > [data-t3p-slot]")].sort((a, b) => Number(a.dataset.t3pSlot) - Number(b.dataset.t3pSlot));
  const from = rows.indexOf(row);
  if (from < 0 || rows.length < 2) return;
  const keys = rows.map((r) => readRow(r)?.key);
  if (keys.some((k) => !k)) return;
  dragging = dragRows(event, rows, row, "data-t3p-dragging", target => {
    dragging = false;
    if (!listening) return;
    if (target !== null && reorderPinnedProject(keys, key, target)) {
      const slot = target + 1;
      toast(slot <= 9 ? `${name} is now ${slot} (Ctrl+Shift+${slot})` : `${name} moved`, 1600);
    }
    pickerSignature = "";
    decoratePicker();
  });
}

// --- Keys ----------------------------------------------------------------------------------------

/** Places the shortcut stays out of: the plus's overlays, the terminal, and the Usage page (its own Ctrl+Shift+1-4). */
function blocked(event) {
  return route().startsWith("/usage") || shortcutBlocked(event);
}

/** True when focus is in a text field that has text: there Ctrl+Shift+arrows select by word. */
function editingText() {
  const el = document.activeElement;
  if (!(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return el.value.length > 0;
  return el.isContentEditable && (el.textContent ?? "").trim().length > 0;
}

function onKeyDown(event) {
  if (isProjectlessShortcut(event)) {
    closeSwitcher();
    if (event.defaultPrevented || blocked(event) || event.target?.closest?.("[data-keybinding-capture]")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;

    // Use T3 Code's default New Without Project binding so it chooses the scratch workspace
    // and opens its own draft, including when the current thread has a project.
    const mac = /Mac/i.test(navigator.platform);
    const shortcut = new KeyboardEvent("keydown", {
      key: "n", code: "KeyN", ctrlKey: !mac, metaKey: mac, altKey: true,
      bubbles: true, cancelable: true, composed: true,
    });
    if ((event.target ?? window).dispatchEvent(shortcut)) {
      toast(`New Without Project needs T3 Code's default ${mac ? "Cmd+Option+N" : "Ctrl+Alt+N"} binding`, 2400);
    }
    return;
  }

  if (switcher) {
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code ?? "");
    const arrow = event.key.startsWith("Arrow");
    // In a field with text, Ctrl+Shift+arrows keep selecting words; the wheel and digits still work.
    const page = event.key === "PageUp" || event.key === "PageDown";
    const handled = event.key === "Escape" || digit || event.key === "Tab" || event.key === "Enter" || ((arrow || page) && !editingText());
    if (!handled) {
      // Any other key is someone else's Ctrl+Shift shortcut: get out of its way.
      if (!isChordKey(event)) closeSwitcher();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat && !event.key.startsWith("Arrow")) return;
    resetAim(switcher);
    if (event.key === "Escape") closeSwitcher();
    else if (page) changePage(event.key === "PageUp" ? -1 : 1);
    else if (digit) {
      const entry = switcher.entries?.find((e) => e.slot === Number(digit[1]));
      if (entry) commit(entry.key);
      else {
        closeSwitcher();
        void openProject({ slot: Number(digit[1]) });
      }
    } else if (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "Tab") step(1); // Shift is part of the chord
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") step(-1);
    else if (event.key === "Enter") finishSelection();
    return;
  }

  const slot = projectSlotFromKey(event);
  if (slot !== null) {
    clearTimeout(holdTimer);
    holdTimer = 0;
    if (blocked(event)) return;
    event.preventDefault();
    event.stopPropagation();
    void openProject({ slot });
    return;
  }

  if (isChordKey(event) && projectChordHeld(event) && !event.repeat) {
    clearTimeout(holdTimer);
    if (blocked(event)) return;
    const url = location.href;
    holdTimer = setTimeout(() => {
      holdTimer = 0;
      if (url === location.href && !busy && !blocked({ target: document.activeElement })) void openSwitcher();
    }, HOLD_MS);
  } else if (!isChordKey(event)) {
    // Ctrl+Shift+<other key> is another shortcut; don't pop the switcher over it.
    clearTimeout(holdTimer);
    holdTimer = 0;
  }
}

function onKeyUp(event) {
  if (projectChordHeld(event)) return;
  clearTimeout(holdTimer);
  holdTimer = 0;
  finishSelection();
}

function finishSelection() {
  if (!switcher) return;
  if (!switcher.entries) {
    // Still loading: if the wheel moved, finish the pick once the list is in (see openSwitcher).
    if (switcher.pending || switcher.motion) switcher.released = true;
    else closeSwitcher();
    return;
  }
  // A hold without a preview, or a return to the center, changes nothing.
  if (switcher.moved && switcher.entries?.[switcher.index]) commit(switcher.entries[switcher.index].key);
  else closeSwitcher();
}

// Ctrl+Shift+wheel moves through the projects instead of zooming or scrolling sideways.
function onWheel(event) {
  if (!projectChordHeld(event)) return;
  if (!switchWheelAllowed(event, switcher?.panel)) return closeSwitcher();
  if (!switcher) {
    if (blocked(event) || busy) return;
    void openSwitcher({ x:event.clientX, y:event.clientY });
  }
  if (!switcher || switcher.released) return;
  event.preventDefault();
  event.stopPropagation();
  const direction = wheelStep(switcher, event);
  if (direction) {
    resetAim(switcher);
    step(direction);
  }
}

const onMove = event => aimSwitcher(switcher, event);
const onResize = () => { if (switcher?.view.hit) closeSwitcher(); };

function onPointerDown(event) {
  if (event.button !== 0 || !event.isPrimary || !switcher?.panel.contains(event.target)) closeSwitcher();
  else switcher.moved = false; // Keep the item under the pointer still until click.
}

const cancel = () => closeSwitcher();
const onVisibility = () => document.hidden && closeSwitcher();

let listening = false;

export const projectSwitcher = {
  id: "project-switcher",
  title: "Ctrl+Shift + 1–9 opens a pinned project thread. Ctrl+Shift+N opens a thread without a project.",
  surfaces: ["web", "desktop"],
  sync() {
    if (!listening) {
      window.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("keyup", onKeyUp, true);
      window.addEventListener("wheel", onWheel, { capture: true, passive: false });
      window.addEventListener("pointerdown", onPointerDown, true);
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointercancel", cancel, true);
      window.addEventListener("resize", onResize);
      window.addEventListener("blur", cancel);
      document.addEventListener("visibilitychange", onVisibility);
      listening = true;
    }
    if (switcher && switcher.url !== location.href) closeSwitcher();
    decoratePicker();
    return document.querySelector(TRIGGER) || cachedProjects() ? "ok" : "idle";
  },
  stop() {
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("wheel", onWheel, { capture: true });
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("pointermove", onMove, true);
    window.removeEventListener("pointercancel", cancel, true);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("blur", cancel);
    document.removeEventListener("visibilitychange", onVisibility);
    listening = false;
    cancelRowDrag();
    closeSwitcher();
    clearPicker();
    pickerSignature = "";
    dragging = false;
    delete document.documentElement.dataset[SILENT];
  },
};
