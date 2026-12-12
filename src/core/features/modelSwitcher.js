import { composerScope, popupOpen, shortcutBlocked, switchWheelAllowed, wheelStep } from "../interactions.js";
import { effectiveOrder } from "../favoriteOrder.js";
import { favoriteSlots, isModifierKey, modelSlotFromKey, stepFavorite, switcherChordHeld } from "../modelKeys.js";
import { aimSwitcher, applyAim, createSwitcher, pageStart, resetAim } from "../switcherView.js";
import { PICKER, clearSilent, composerHandle, inPicker, pickerBusy, waitFor, withPicker } from "../pickerDriver.js";
import { toast } from "../styles.js";
import { pickerContext, readOrder } from "./arrangeFavorites.js";

// Ctrl+Alt+1-9 switches to a favorite model; holding Ctrl+Alt opens the switcher. Both open the model
// picker unseen on its Favorites tab, read the same list Arrange Favorites numbers, and select through
// the native combobox's own callback, so upstream's provider guard and persistence apply.

const HOLD_MS = 350;
const FAVORITES_TAB = '[data-model-picker-provider="favorites"] button';

/** The open picker's favorites, on the Favorites tab. Clicks the tab first if another one shows. */
async function favoritesContext() {
  await waitFor(() => document.querySelector(PICKER), 600);
  const tab = document.querySelector(`${PICKER} ${FAVORITES_TAB}`);
  if (!tab) return null;
  if (tab.getAttribute("aria-pressed") !== "true") tab.click();
  await waitFor(() => pickerContext(), 600);
  return pickerContext();
}

/** Favorites in the order the user sees: the arranged order, or the native one if that's switched off. */
function slotsOf(context) {
  const arranged = window.__t3p?.enabled?.().includes("arrange-favorites") !== false;
  const order = effectiveOrder(arranged ? readOrder(context.storageKey) : [], context.models.keys());
  return favoriteSlots(order, context.models);
}

const openPicker = (handle) => handle.toggleModelPicker();

async function readFavorites(state) {
  return withPicker(state.found, openPicker, async () => {
    const context = await favoritesContext();
    return context ? slotsOf(context) : [];
  });
}

/** Selects favorite `slot` (or the one with `key`). Toasts the result. */
async function chooseFavorite(found, { slot, key }, event, current = composerScope(found.editor)) {
  const request = ++generation;
  const outcome = await withPicker(found, openPicker, async () => {
    const context = await favoritesContext();
    if (!listening || request !== generation || !current() || popupOpen(true)) return null;
    if (!context) return { message: "No favorite models to switch to" };
    const slots = slotsOf(context);
    const entry = slots.find((s) => (key ? s.key === key : s.slot === slot));
    if (!entry) return { message: key ? "Favorite is no longer available" : `No favorite model ${slot}` };
    if (entry.disabled) return { message: `${entry.name} isn't available right now` };
    if (!entry.selected) context.combobox.onValueChange(entry.key, { event });
    return { message: `Model: ${entry.name} (${entry.provider})` };
  });
  if (outcome) toast(outcome.message, 1800);
}

let holdTimer = 0;
let switcher = null;
let generation = 0;
let listening = false;

function closeSwitcher() {
  clearTimeout(holdTimer);
  holdTimer = 0;
  switcher?.view.panel.remove();
  switcher = null;
}

function commit(request, event) {
  const state = switcher;
  closeSwitcher();
  if (!state || !request || !state.current() || pickerBusy()) return;
  void chooseFavorite(state.found, request, event, state.current).catch(() => toast("Couldn’t switch models."));
}

function select(index, event) {
  const entry = switcher?.entries?.[index];
  commit(entry && !entry.disabled && !entry.selected ? { key: entry.key } : null, event);
}

function finish(event) {
  if (!switcher.entries && (switcher.pending || switcher.digit || switcher.motion)) {
    switcher.released = event;
    return;
  }
  if (switcher.digit) commit({ slot: switcher.digit }, event);
  else if (switcher.active) select(switcher.index, event);
  else closeSwitcher();
}

function highlight(index, active) {
  const state = switcher;
  if (!state?.entries || (index === state.index && state.active === active)) return;
  state.index = index;
  state.active = active;
  state.view.render(state.entries, index, active);
}

function step(offset) {
  if (!switcher.entries) {
    switcher.pending += offset;
    return;
  }
  const next = stepFavorite(switcher.entries, switcher.index, offset);
  if (next >= 0) highlight(next, true);
}

function changePage(direction) {
  if (!switcher?.entries) return;
  const next = pageStart(switcher.index, switcher.entries.length, direction);
  if (next === switcher.index) return;
  if (switcher.view.hit) return highlight(next, false);
  const available = stepFavorite(switcher.entries, next - 1, 1);
  if (available >= 0) highlight(available, true);
}

async function openSwitcher(found, point) {
  closeSwitcher();
  const view = createSwitcher("models", {
    select, changePage, point, preview: i => highlight(i < 0 ? switcher.index : i, i >= 0),
  });
  const state = { found, current: composerScope(found.editor), view, anchor:view.anchor, index: -1, pending: 0, active: false };
  switcher = state;
  const slots = await readFavorites(state).catch(() => null);
  if (state !== switcher) return;
  if (!state.current() || popupOpen(true) || !slots) return closeSwitcher();
  state.entries = slots;
  state.index = slots.findIndex(s => s.selected);
  view.render(slots, state.index, false);
  if (state.pending) step(state.pending);
  if (state.motion) applyAim(state);
  if (state.digit || state.released) finish(state.released || state.digitEvent);
}

function onMove(event) {
  aimSwitcher(switcher, event);
}

function onPointerDown(event) {
  if (!switcher?.view.panel.contains(event.target) || event.button !== 0 || !event.isPrimary) {
    closeSwitcher();
    return;
  }
  // Moving the list or resizing the hub during a press can steal the click.
  switcher.active = false;
}

function target(event) {
  const allowPicker = inPicker(event.target);
  return shortcutBlocked(event, allowPicker) ? null : composerHandle();
}

function onKeyDown(event) {
  if (event.defaultPrevented || event.isComposing || event.getModifierState?.("AltGraph")) return closeSwitcher();
  if (switcher) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeSwitcher();
      return;
    }
    if (switcher.released || !switcherChordHeld(event)) return closeSwitcher();
    if (isModifierKey(event)) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code ?? "");
    const key = event.key;
    if (!digit && !["ArrowRight","ArrowDown","ArrowLeft","ArrowUp","Tab","PageUp","PageDown","Enter"].includes(key)) return closeSwitcher();
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat && !key.startsWith("Arrow")) return;
    resetAim(switcher);
    if (digit) {
      switcher.digit = Number(digit[1]);
      switcher.digitEvent = event;
      if (switcher.entries) finish(event);
    } else if (key === "Enter") finish(event);
    else if (key === "PageUp" || key === "PageDown") {
      changePage(key === "PageUp" ? -1 : 1);
    } else step(key === "ArrowRight" || key === "ArrowDown" || (key === "Tab" && !event.shiftKey) ? 1 : -1);
    return;
  }

  const slot = modelSlotFromKey(event);
  if (slot !== null) {
    closeSwitcher();
    const found = target(event);
    if (!found) return;
    event.preventDefault();
    event.stopPropagation();
    if (!pickerBusy()) void chooseFavorite(found, { slot }, event).catch(() => toast("Couldn’t switch models."));
    return;
  }

  if (isModifierKey(event) && switcherChordHeld(event) && !event.repeat) {
    closeSwitcher();
    const found = target(event);
    if (!found) return;
    const current = composerScope(found.editor);
    holdTimer = setTimeout(() => {
      holdTimer = 0;
      const handle = target({ target: document.activeElement });
      if (handle && current() && !pickerBusy()) void openSwitcher(handle);
    }, HOLD_MS);
  } else if (!isModifierKey(event)) closeSwitcher();
}

function onKeyUp(event) {
  if (switcherChordHeld(event)) return;
  clearTimeout(holdTimer);
  holdTimer = 0;
  if (!switcher || switcher.released) return;
  event.preventDefault();
  event.stopPropagation();
  finish(event);
}

function onWheel(event) {
  if (!switcherChordHeld(event)) return;
  if (!switchWheelAllowed(event, switcher?.view.panel)) return closeSwitcher();
  if (!switcher) {
    const found = target(event);
    if (!found || pickerBusy()) return;
    void openSwitcher(found, { x: event.clientX, y: event.clientY });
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

const cancel = () => { generation++; closeSwitcher(); };
const onResize = () => { if (switcher?.view.hit) closeSwitcher(); };
const onVisibility = () => document.hidden && cancel();

export const modelSwitcher = {
  id: "model-switcher",
  title: "Ctrl+Alt opens favorite models · 1–9 picks a favorite",
  surfaces: ["web", "desktop"],
  sync() {
    if (!listening) {
      window.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("keyup", onKeyUp, true);
      window.addEventListener("wheel", onWheel, { capture: true, passive: false });
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointerdown", onPointerDown, true);
      window.addEventListener("pointercancel", cancel, true);
      window.addEventListener("resize", onResize);
      window.addEventListener("blur", cancel);
      document.addEventListener("visibilitychange", onVisibility);
      listening = true;
    }
    if (switcher && !switcher.current()) closeSwitcher();
    return composerHandle() ? "ok" : "idle";
  },
  stop() {
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("wheel", onWheel, { capture: true });
    window.removeEventListener("pointermove", onMove, true);
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("pointercancel", cancel, true);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("blur", cancel);
    document.removeEventListener("visibilitychange", onVisibility);
    listening = false;
    cancel();
    clearSilent();
  },
};
