import { bindOption } from "./interactions.js";
import { accent, accentModel } from "./labColors.js";
import { cycle } from "./modelKeys.js";
import { svgIcon } from "./icons.js";
import { switcherLayout } from "./switcherPreferences.js";
import { createWheel, PAGE_SIZE } from "./features/switcherWheel.js";

// Pages use the same boundaries as the wheel, including its short last page.
export function pageStart(index, count, direction) {
  if (count <= PAGE_SIZE) return index;
  const page = Math.floor(Math.max(0, index) / PAGE_SIZE);
  return cycle(page, direction, Math.ceil(count / PAGE_SIZE)) * PAGE_SIZE;
}

// Only enabled switchers listen for pointer movement. Remember where to open the next wheel.
let pointer;

// The hold may start before the native picker has supplied its rows. Only the most recent
// input wins, and a clamped wheel must never make a selection under a stationary cursor.
export function resetAim(state) {
  state.motion = null;
  state.aiming = false;
  state.anchor = pointer ?? state.anchor;
}

export function aimSwitcher(state, event) {
  if (!event.isPrimary || event.pointerType === "touch") return;
  if (pointer?.x !== event.clientX || pointer?.y !== event.clientY) pointer = { x:event.clientX, y:event.clientY };
  if (!state?.view?.hit || state.released || event.buttons) return;
  const anchor = state.anchor ??= pointer;
  if (!state.aiming && Math.hypot(pointer.x - anchor.x, pointer.y - anchor.y) < 5) return;
  state.aiming = true;
  state.motion = event.target?.closest?.(".t3p-wheel-help") ? null : pointer;
  if (state.entries) applyAim(state);
}

export function applyAim(state) {
  const point = state.motion;
  state.motion = null;
  const hit = point ? state.view.hit(point.x, point.y) : -1;
  state.view.preview(hit);
}

function paintSwitchOption(element, entry) {
  if (entry.lab) return accent(element, entry.lab, entry.tone);
  if (entry.provider !== undefined) return accentModel(element, entry);
  const ink = entry.color || "var(--ring, #789eff)";
  element.style.setProperty("--lab-shade", ink);
  element.style.setProperty("--lab-edge", ink);
  element.style.setProperty("--lab-strength", "10%");
}

function projectIcon(entry) {
  const icon = entry.icon ? document.createElement("img") : svgIcon(["M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"]);
  if (entry.icon) {
    icon.alt = "";
    icon.src = entry.icon;
  }
  icon.classList.add("t3p-switch-icon");
  return icon;
}

function switcherElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

const titles = { models: "Favorite models", projects: "Projects", effort: "Reasoning effort" };
export function createSwitcher(kind, { select, preview, changePage, point, direction }) {
  const layout = switcherLayout(kind);
  const panel = document.createElement("div");
  panel.dataset.t3pCarousel = kind;
  panel.dataset.layout = layout;
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", titles[kind]);
  const projects = kind === "projects";
  const effort = kind === "effort";
  const modifier = /Mac/i.test(navigator.platform) ? "Option" : "Alt";
  const chord = projects ? "Ctrl + Shift" : effort ? modifier : "Ctrl + " + modifier;
  const loading = projects ? "Loading projects…" : effort ? "Loading effort levels…" : "Loading favorites…";
  const empty = projects ? "No projects yet" : effort ? "No effort levels" : "No favorites";
  const anchor = point ?? pointer ?? { x:innerWidth / 2, y:innerHeight / 2 };
  if (layout === "wheel") {
    const view = createWheel({ panel, anchor, select, changePage, paint:paintSwitchOption, projectIcon, kind, chord, loading, empty, direction });
    return { panel, anchor, preview, ...view };
  }

  const vertical = layout === "vertical";
  panel.className = "t3p-carousel t3p-switch-list";
  const heading = switcherElement("div", "t3p-switch-heading");
  const counter = switcherElement("span");
  const title = switcherElement("strong", "", titles[kind]);
  heading.append(title, counter);
  const list = switcherElement("div", "t3p-carousel-list");
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", titles[kind]);
  list.setAttribute("aria-orientation", layout);
  const footer = switcherElement("div", "t3p-switch-footer");
  const hint = switcherElement("span", "", loading);
  const cancel = switcherElement("span");
  cancel.append(switcherElement("kbd", "", "Esc"), " Cancel");
  footer.append(hint, cancel);
  panel.append(heading, list, footer);
  document.body.append(panel);
  let previous;
  let options = [];
  function render(entries, index, active) {
    if (!entries) return;
    if (previous !== entries) {
      previous = entries;
      options = entries.map((entry, i) => {
        const item = switcherElement("div", "t3p-carousel-item");
        item.id = `t3p-${kind}-${i}`;
        paintSwitchOption(item, entry);
        item.setAttribute("role", "option");
        item.setAttribute("aria-disabled", String(!!entry.disabled));
        const selected = entry.current || entry.selected;
        if (selected) item.setAttribute("aria-current", "true");
        if (projects) item.append(projectIcon(entry));
        const text = switcherElement("div", "t3p-switch-text");
        text.append(switcherElement("span", "", entry.name));
        if (entry.provider) text.append(switcherElement("small", "", entry.provider));
        item.append(text);
        if (selected || entry.disabled) item.append(switcherElement("small", "", entry.disabled ? "Unavailable" : "Current"));
        if (entry.slot && entry.slot <= 9 && !entry.disabled) {
          item.setAttribute("aria-keyshortcuts", (projects ? "Control+Shift+" : "Control+Alt+") + entry.slot);
          item.append(switcherElement("kbd", "", String(entry.slot)));
        }
        item.title = [entry.name, entry.provider, entry.pinned && "Pinned", selected && "Current"].filter(Boolean).join(" · ");
        bindOption(item, event => select(i, event));
        return item;
      });
      list.replaceChildren(...options);
    }
    const highlight = active ? index : entries.findIndex(entry => entry.current || entry.selected);
    options.forEach((item, i) => item.setAttribute("aria-selected", String(i === highlight)));
    if (options[highlight]) list.setAttribute("aria-activedescendant", options[highlight].id);
    else list.removeAttribute("aria-activedescendant");
    options[Math.max(0,index)]?.scrollIntoView({ block:"nearest", inline:"nearest" });
    const label = options[highlight]?.querySelector(".t3p-switch-text > span");
    const clipped = label && label.scrollHeight > label.clientHeight + 1;
    const text = clipped ? entries[highlight].name : titles[kind];
    if (title.textContent !== text) title.textContent = text;
    counter.textContent = entries.length && index >= 0 ? `${index + 1} / ${entries.length}` : "";
    const arrows = vertical ? "↑ ↓" : "← →";
    hint.textContent = !entries.length ? (projects ? empty : "Star a model in the picker") :
      active && entries[index]?.selected ? "Current model" :
      active ? (projects ? "Release for a new thread" : "Release to switch") :
      `${arrows} or scroll${projects ? "  ·  N No project" : ""}`;
  }
  return { panel, render };
}
