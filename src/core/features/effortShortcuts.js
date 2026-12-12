import { speedChoices, renderSpeed, paintSpeed } from "../responseSpeed.js";
import { accent, effortTone, labFor } from "../labColors.js";
import { decodeModelKey } from "../favoriteOrder.js";
import { findPropsUp } from "../react.js";
import { bindOption, composerScope, shortcutBlocked, switchWheelAllowed, wheelStep } from "../interactions.js";
import { EFFORT_KEY_RANGE, MAX_EFFORT_KEY, effortChordHeld, effortLevelFromKey, effortRowLabel, pickEffortRow, stepEffortIndex } from "../effortKeys.js";
import { clearSilent, composerHandle, inPicker, pickerBusy, waitFor, withPicker } from "../pickerDriver.js";
import { toast } from "../styles.js";
import { effortDirection, switcherLayout } from "../switcherPreferences.js";
import { aimSwitcher, applyAim, createSwitcher, resetAim } from "../switcherView.js";

// openControl("composer.effort") opens the model picker on its effort column, exactly as upstream's
// Mod+Shift+E does, and the level is then picked by clicking its row, so upstream's own handler
// persists the choice.

/** Rows of the effort control: the first radio group of effort rows in the open picker. */
function effortRows() {
  for (const group of document.querySelectorAll("[role='radiogroup']")) {
    // Stable releases mark the rows with a bare data-effort-level; newer ones put the label in it.
    const rows = group.querySelectorAll("[data-effort-row][data-effort-level]");
    if (rows.length) return [...rows];
  }
  return [];
}

function modelKey() {
  const search = document.querySelector('[data-model-picker-content] input[role="combobox"]');
  const selected = search && findPropsUp(search, p => Array.isArray(p.filteredItems) && typeof p.onValueChange === "function");
  return Array.isArray(selected?.value) ? selected.value[0] : selected?.value;
}

function effortLab() {
  const search = document.querySelector('[data-model-picker-content] input[role="combobox"]');
  const choice = search && findPropsUp(search,p => Array.isArray(p.filteredItems) && typeof p.onValueChange === "function");
  const key = decodeModelKey(Array.isArray(choice?.value) ? choice.value[0] : choice?.value);
  if (key) {
    const catalog = findPropsUp(search,p => p.modelOptionsByInstance instanceof Map && Array.isArray(p.instanceEntries));
    const model = catalog?.modelOptionsByInstance.get(key.instanceId)?.find(m => m.slug === key.slug);
    const provider = catalog?.instanceEntries.find(p => p.instanceId === key.instanceId)?.displayName;
    return labFor({name:model?.name, slug:key.slug, provider:provider || key.instanceId});
  }
  const labels = document.querySelectorAll("[data-chat-composer-form] button[aria-label]");
  for (const button of labels) {
    const lab = labFor({name:button.getAttribute("aria-label")});
    if (lab.label !== "Model") return lab;
  }
  return labFor();
}

function syncKeyHints(rows) {
  if (!rows.length) return;
  const lab = effortLab();
  const modifier = /Mac/i.test(navigator.platform) ? "⌥" : "Alt+";
  rows.forEach((row, index) => {
    const key = index + 1;
    let hint = row.querySelector("[data-t3p-effort-key]");
    if (key > MAX_EFFORT_KEY || row.disabled) {
      if (hint) {
        hint.remove();
        row.removeAttribute("aria-keyshortcuts");
      }
      return;
    }
    if (!hint) {
      hint = document.createElement("kbd");
      hint.className = "t3p-effort-key";
      hint.dataset.t3pEffortKey = "";
      hint.setAttribute("aria-hidden", "true");
      row.append(hint);
    }
    accent(hint,lab,effortTone(index,rows.length));
    const label = `${modifier}${key}`;
    if (hint.textContent !== label) {
      hint.textContent = label;
      row.setAttribute("aria-keyshortcuts", `Alt+${key}`);
    }
  });
}

function withEffortRows(found, useRows) {
  return withPicker(found, (handle) => handle.openControl("composer.effort"), async () => {
    // A model without effort levels shows a "No effort levels" row instead, so don't wait long.
    await waitFor(() => effortRows().length > 0, 600);
    if (!found.editor.isConnected) return null;
    return useRows(effortRows());
  });
}

async function setEffort(level, found, expectedLabel, state) {
  const current = composerScope(found.editor);
  const pick = await withEffortRows(found, (rows) => {
    if (!listening || !current()) return null;
    if (state && state.model !== modelKey()) return null;
    const next = state?.speeds[state.speed];
    if (next && !next.current) {
      const live = speedChoices();
      const target = live[state.speed];
      if (!target || target.disabled || target.name !== next.name ||
          live.find(e => e.current)?.name !== state.speeds.find(e => e.current)?.name) return null;
      if (level) {
        const effort = pickEffortRow(rows, level);
        if (!effort.row || effort.label !== expectedLabel) return null;
      }
      target.row.click();
      return { speed: next.name };
    }
    const pick = pickEffortRow(rows, level);
    if (pick.row && expectedLabel !== undefined && pick.label !== expectedLabel) return null;
    pick.row?.click();
    return pick;
  });
  if (pick?.speed) {
    // A native speed click can remount the picker. Re-read the committed model
    // before changing effort so a stale callback cannot undo the speed change.
    if (level && listening && state.valid()) {
      const live = composerHandle();
      if (live?.editor === found.editor) {
        await setEffort(level, live, expectedLabel, { model:state.model, speeds:[] });
      }
    } else toast(`Speed: ${pick.speed}`, 1800);
    return;
  }
  if (pick) toast(pick.row ? `Effort: ${pick.label}` : pick.reason, 1800);
}

const HOLD_MS = 350;
let holdTimer = 0;
let carousel = null;

function closeCarousel() {
  clearTimeout(holdTimer);
  holdTimer = 0;
  carousel?.panel.remove();
  carousel = null;
}

function chooseLevel(level, expectedLabel) {
  const state = carousel;
  if (!state) return;
  if (!state.entries) {
    state.digit = level;
    return;
  }
  closeCarousel();
  const found = composerHandle();
  if (state.valid() && found?.editor === state.editor) {
    void setEffort(level, found, expectedLabel || state.entries[level - 1]?.name, state);
  }
}

function finishCarousel() {
  const { entries, index, current } = carousel;
  if (entries?.[index] && !entries[index].disabled && index !== current) chooseLevel(index + 1, entries[index].name);
  else if (carousel.speeds?.[carousel.speed]?.current === false) chooseLevel(0);
  else closeCarousel();
}

function highlightLevel(state) {
  const { items, index, panel, list, hint, current } = state;
  if (state.view) return state.view.render(state.entries, index, state.active);
  items.forEach((item, i) => {
    item.setAttribute("aria-selected", String(i === index));
  });
  if (!items.length) return;
  panel.style.setProperty("--t3p-effort-fill", `${100 * (index + 1) / items.length}%`);
  if (items[index]) {
    list.setAttribute("aria-activedescendant", items[index].id);
    items[index].scrollIntoView({ block: "nearest", inline: "nearest" });
    if (state.readout) state.readout.textContent = `Effort · ${state.entries[index].name}`;
  }
  if (state.entries.some(entry => !entry.disabled)) {
    const modifier = /Mac/i.test(navigator.platform) ? "Option" : "Alt";
    hint.textContent = index === current && state.speed === state.initialSpeed ? (state.horizontal && !state.speeds.length ? "← → or scroll" : "↑ ↓ or scroll") : `Release ${modifier} to apply`;
  }
}

function step(state, direction) {
  resetAim(state);
  if (!state.entries) {
    state.pending.push({ direction });
    return;
  }
  state.index = stepEffortIndex(state.entries, state.index, direction);
  state.active = true;
  highlightLevel(state);
}

function previewLevel(index) {
  if (!carousel?.entries) return;
  if (index < 0 && carousel.aiming) {
    carousel.speed = carousel.initialSpeed;
    paintSpeed(carousel);
  }
  const active = index >= 0;
  if (!active) index = carousel.current;
  if (index === carousel.index && active === carousel.active) return;
  carousel.index = index;
  carousel.active = active;
  highlightLevel(carousel);
}

function createMeter(layout) {
  const panel = document.createElement("div");
  panel.className = "t3p-carousel";
  panel.dataset.layout = layout;
  const title = document.createElement("div");
  title.className = "t3p-effort-title";
  title.textContent = "Reasoning effort";
  const list = document.createElement("div");
  list.className = "t3p-effort-list";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Reasoning effort");
  list.setAttribute("aria-orientation", layout);
  const footer = document.createElement("div");
  footer.className = "t3p-effort-footer";
  const hint = document.createElement("span");
  hint.textContent = "Loading effort levels…";
  footer.append(hint);
  panel.append(title, list, footer);
  return { panel, title, list, hint, footer };
}

async function openCarousel(found, point) {
  const direction = effortDirection();
  const layout = switcherLayout("effort");
  const view = layout === "wheel" ? createSwitcher("effort", {
    point, direction, preview: previewLevel, select: i => chooseLevel(i + 1, carousel.entries[i].name),
  }) : null;
  const controls = view ? { panel:view.panel } : createMeter(layout);
  const { panel, title, list, hint, footer } = controls;
  panel.dataset.t3pEffortCarousel = direction;
  if (!view) document.body.append(panel);
  const state = { ...controls, view, anchor:view?.anchor, active:false, horizontal:layout === "horizontal",
    topDown:direction === "down", editor: found.editor, valid: composerScope(found.editor), entries: null, pending: [], wheelSum: 0 };
  carousel = state;

  let lab;
  const entries = await withEffortRows(found, rows => {
    lab = effortLab();
    state.model = modelKey();
    state.speeds = speedChoices().map(({name,disabled,current}) => ({name,disabled,current}));
    state.speed = state.initialSpeed = state.speeds.findIndex(e => e.current);
    return rows.map((row, index) => ({
      name: effortRowLabel(row) || String(index + 1),
      disabled: row.disabled,
      current: row.getAttribute("aria-checked") === "true",
      slot: index < MAX_EFFORT_KEY ? index + 1 : null,
      lab, tone: effortTone(index, rows.length),
    }));
  }).catch(() => null);
  if (carousel !== state) return;
  if (!entries || !state.valid()) {
    closeCarousel();
    return;
  }
  state.entries = entries;
  state.current = entries.findIndex(entry => entry.current);
  state.index = state.current;
  for (const { direction, horizontal } of state.pending) {
    if (horizontal && state.speeds.length) state.speed = stepEffortIndex(state.speeds, state.speed, direction);
    else {
      state.index = stepEffortIndex(entries, state.index, direction);
      state.active = true;
    }
  }
  renderSpeed(state);
  if (state.digit) {
    chooseLevel(state.digit);
    return;
  }
  if (view) {
    highlightLevel(state);
    if (state.motion) applyAim(state);
  }
  if (state.released) {
    if (!entries.length && !state.speeds.length) toast("This model has no effort levels", 1800);
    finishCarousel();
    return;
  }
  if (view) return;
  if (entries.length && !entries.every(entry => entry.disabled)) {
    const cancel = document.createElement("span");
    cancel.append(Object.assign(document.createElement("kbd"), { textContent: "Esc" }), " Cancel");
    footer.append(cancel);
  } else {
    hint.textContent = entries.length ? "Effort is set in the message (ultrathink)" : "This model has no effort levels";
  }
  accent(panel, lab, 1);
  if (state.horizontal && entries.length * 96 + 50 > innerWidth) {
    panel.dataset.condensed = "";
    state.readout = title.firstChild;
  }
  if (lab.label !== "Model") title.append(Object.assign(document.createElement("span"), { textContent: lab.label }));
  // Digits follow native indexes. DOM order follows the displayed rows for screen readers.
  const scale = document.createElement("div");
  scale.className = "t3p-effort-scale";
  const meter = document.createElement("div");
  meter.className = "t3p-effort-meter";
  meter.setAttribute("aria-hidden", "true");
  scale.append(meter);
  if (entries.length) list.append(scale);
  state.items = entries.map((entry, index) => {
    const item = document.createElement("div");
    item.className = "t3p-effort-level";
    item.id = `t3p-effort-level-${index + 1}`;
    accent(item,lab,entry.tone);
    item.title = `${lab.label} · ${entry.name} · effort ${index+1} of ${entries.length}`;
    item.setAttribute("role", "option");
    item.setAttribute("aria-disabled", String(entry.disabled));
    item.append(Object.assign(document.createElement("span"), { textContent: entry.name }));
    if (entry.current) {
      item.setAttribute("aria-current", "true");
      item.append(Object.assign(document.createElement("small"), { textContent: "Current" }));
    }
    if (entry.slot && !entry.disabled) item.setAttribute("aria-keyshortcuts", `Alt+${entry.slot}`);
    if ((entry.slot && !entry.disabled) || state.readout) {
      item.append(Object.assign(document.createElement("kbd"), { textContent: String(index + 1) }));
    }
    bindOption(item, () => chooseLevel(index + 1, entry.name));
    if (state.horizontal || state.topDown) scale.append(item);
    else scale.prepend(item);
    return item;
  });
  const shades = state.items.map(item => item.style.getPropertyValue("--lab-shade"));
  if (shades.length) meter.style.setProperty("--t3p-effort-ink",
    shades.length === 1 ? shades[0] : `linear-gradient(to ${state.horizontal ? "right" : "top"}, ${shades.join(", ")})`);
  highlightLevel(state);
}

function targetComposer(event) {
  return shortcutBlocked(event, inPicker(event.target)) ? null : composerHandle();
}

// A wheel tick or vertical arrow can arrive before the Alt hold timer fires.
// openCarousel sets up the pending steps before it waits for the native picker.
function startStepping(event) {
  if (carousel) return carousel;
  const found = targetComposer(event);
  if (!found || pickerBusy()) return null;
  closeCarousel();
  void openCarousel(found, event.type === "wheel" ? { x:event.clientX, y:event.clientY } : undefined);
  return carousel;
}

function stepVertical(state, direction) {
  step(state, state.topDown ? direction : -direction);
}

function stepSpeed(state, direction) {
  if (!state.entries) {
    state.pending.push({ direction, horizontal: true });
  } else if (state.speeds.length) {
    resetAim(state);
    state.speed = stepEffortIndex(state.speeds, state.speed, direction);
    paintSpeed(state);
    highlightLevel(state);
  } else step(state, direction);
}

function onKeyDown(event) {
  const level = effortLevelFromKey(event);
  if (carousel && !carousel.valid()) closeCarousel();
  const vertical = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
  if (vertical && effortChordHeld(event) && (carousel || (holdTimer && !inPicker(event.target)))) {
    const state = startStepping(event);
    if (state) {
      event.preventDefault();
      event.stopPropagation();
      stepVertical(state, vertical);
      return;
    }
  }
  if (carousel && effortChordHeld(event)) {
    if (event.key === "Alt") return;
    if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return closeCarousel();
    const higher = event.key === "ArrowRight";
    const lower = event.key === "ArrowLeft";
    if (event.key === "Escape" || level !== null || higher || lower || event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") closeCarousel();
      else if (level !== null) chooseLevel(level);
      else if (event.key === "Enter") {
        if (carousel.entries) finishCarousel();
        else carousel.released = true;
      } else if (!event.repeat) stepSpeed(carousel, higher ? 1 : -1);
      return;
    }
  }
  if (event.key === "Alt" && event.repeat) return;
  closeCarousel();
  const found = level !== null || (event.key === "Alt" && effortChordHeld(event)) ? targetComposer(event) : null;
  if (!found) return;
  if (level === null) {
    holdTimer = setTimeout(() => {
      holdTimer = 0;
      const current = targetComposer({ target: document.activeElement });
      if (current?.editor === found.editor && !pickerBusy()) void openCarousel(current);
    }, HOLD_MS);
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  if (!pickerBusy()) void setEffort(level, found);
}

function onKeyUp(event) {
  if (event.key !== "Alt" || event.altKey) return;
  clearTimeout(holdTimer);
  holdTimer = 0;
  if (!carousel) return;
  event.preventDefault();
  event.stopPropagation();
  if (!carousel.entries && (carousel.pending.length || carousel.digit || carousel.motion)) carousel.released = true;
  else finishCarousel();
}

function onWheel(event) {
  if (!effortChordHeld(event)) return;
  if (!switchWheelAllowed(event, carousel?.panel)) return closeCarousel();
  const state = startStepping(event);
  if (!state) return;
  event.preventDefault();
  event.stopPropagation();
  const direction = wheelStep(state, event);
  if (!direction) return;
  // Horizontal trackpad swipes follow the bar like Left/Right. The user's
  // direction preference controls the vertical axis only.
  if (state.horizontal && Math.abs(event.deltaX) > Math.abs(event.deltaY)) step(state, direction);
  else stepVertical(state, direction);
}

const onMove = event => aimSwitcher(carousel, event);
const onResize = () => { if (carousel?.view || carousel?.horizontal) closeCarousel(); };

function onPointerDown(event) {
  if (event.button !== 0 || !event.isPrimary || !carousel?.panel.contains(event.target)) closeCarousel();
  else if (carousel.entries) {
    carousel.index = carousel.current;
    carousel.active = false;
  }
}

const onVisibility = () => document.hidden && closeCarousel();
let listening = false;

export const effortShortcuts = {
  id: "effort-shortcuts",
  title: `Alt/Option + ${EFFORT_KEY_RANGE} picks effort (hold or scroll to see levels)`,
  surfaces: ["web", "desktop"],
  sync() {
    if (!listening) {
      window.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("keyup", onKeyUp, true);
      window.addEventListener("wheel", onWheel, { capture: true, passive: false });
      window.addEventListener("pointerdown", onPointerDown, true);
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointercancel", closeCarousel, true);
      window.addEventListener("resize", onResize);
      window.addEventListener("blur", closeCarousel);
      document.addEventListener("visibilitychange", onVisibility);
      listening = true;
    }
    const found = composerHandle();
    if (carousel && (carousel.editor !== found?.editor || !carousel.valid())) closeCarousel();
    if (found) syncKeyHints(effortRows());
    return found ? "ok" : "idle";
  },
  stop() {
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("wheel", onWheel, true);
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("pointermove", onMove, true);
    window.removeEventListener("pointercancel", closeCarousel, true);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("blur", closeCarousel);
    document.removeEventListener("visibilitychange", onVisibility);
    listening = false;
    closeCarousel();
    clearSilent();
    for (const hint of document.querySelectorAll("[data-t3p-effort-key]")) {
      hint.parentElement?.removeAttribute("aria-keyshortcuts");
      hint.remove();
    }
  },
};
