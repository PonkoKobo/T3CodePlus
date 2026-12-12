import { findPropsUp } from "./react.js";

// T3 portals the speed group beside the effort column. Other groups in the
// same popover change unrelated options, so require the native traits and rows.
export function speedChoices() {
  const effort = document.querySelector("[data-effort-row][data-effort-level]");
  const traits = effort && findPropsUp(effort, p => Array.isArray(p.traits?.selectDescriptors))?.traits;
  const tier = traits?.selectDescriptors.find(option => option.id === "serviceTier");
  for (const group of document.querySelectorAll("[role=radiogroup]")) {
    const props = findPropsUp(group, p => p.traits?.instanceId && p.traits.model);
    if (!props) continue;
    const rows = [...group.querySelectorAll('button[role=radio]')];
    if (rows.length < 2) continue;
    const controls = rows.map(row => findPropsUp(row, p => typeof p.onPick === "function" &&
      typeof p.checked === "boolean" && typeof p.label === "string"));
    if (controls.some(p => !p)) continue;
    // fastMode uses a stable speed field even with translated labels. serviceTier
    // uses the provider's option labels and may expose more than two tiers.
    const toggle = controls.every(p => p.speed === "Standard" || p.speed === "Fast");
    const service = tier
      ? group.getAttribute("aria-label") === tier.label &&
        controls.every(p => tier.options?.some(option => option.label === p.label))
      : controls.every(p => ["Standard", "Fast", "Ultrafast"].includes(p.label));
    if (!toggle && !service) continue;
    const entries = rows.map((row,i) => ({
      name: controls[i].label, disabled: row.disabled || row.getAttribute("aria-disabled") === "true",
      current: row.getAttribute("aria-checked") === "true", row,
    }));
    if (entries.filter(e => e.current).length !== 1 || !entries.some(e => !e.current && !e.disabled)) continue;
    return entries;
  }
  return [];
}

export function renderSpeed(state) {
  if (!state.speeds.length) return;
  const strip = document.createElement("div");
  strip.className = "t3p-speed";
  strip.style.gridTemplateColumns = `repeat(${state.speeds.length}, minmax(0,1fr))`;
  strip.setAttribute("role", "listbox");
  strip.setAttribute("aria-label", "Response speed");
  strip.setAttribute("aria-orientation", "horizontal");
  strip.setAttribute("aria-live", "polite");
  strip.innerHTML = '<span>Response speed</span><kbd>← →</kbd>';
  state.speeds.forEach((entry,i) => {
    const item = document.createElement("span");
    item.setAttribute("role", "option");
    item.textContent = entry.name;
    if (entry.current) item.setAttribute("aria-current","true");
    item.setAttribute("aria-disabled",String(entry.disabled));
    strip.append(item);
    entry.item = item;
  });
  state.panel.insertBefore(strip, state.footer || state.panel.querySelector(".t3p-wheel-help"));
  paintSpeed(state);
}

export function paintSpeed(state) {
  state.speeds.forEach((entry,i) => entry.item?.setAttribute("aria-selected",String(state.speed === i)));
}
