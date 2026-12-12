import { bindOption } from "../interactions.js";
import { radialIndex } from "../modelKeys.js";

export const PAGE_SIZE = 9;
const NS = "http://www.w3.org/2000/svg";
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const point = (degrees, r) => {
  const a = degrees * Math.PI / 180;
  return [200 + Math.sin(a) * r, 200 - Math.cos(a) * r];
};

function sector(angle, count) {
  const half = 180 / count;
  const a = angle - half, b = angle + half;
  const large = count === 1 ? 1 : 0;
  return `M${point(a + .5, 196)} A196 196 0 ${large} 1 ${point(b - .5, 196)} L${point(b - 1.2, 77)} A77 77 0 ${large} 0 ${point(a + 1.2, 77)}Z`;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// Keep both ends of long names. Measuring the text range avoids rounding errors that
// let the browser add a second ellipsis. Binary search also bounds the layout work.
function fitName(name) {
  const range = document.createRange();
  const available = name.parentElement.getBoundingClientRect().width - 1;
  function fits() {
    range.selectNodeContents(name);
    return range.getBoundingClientRect().width <= available;
  }
  if (fits()) return;
  const letters = [...name.textContent];
  const clipped = length => {
    const tail = Math.min(5, Math.ceil(length / 3));
    return letters.slice(0, length - tail).join("") + "…" + (tail ? letters.slice(-tail).join("") : "");
  };
  let low = 0, high = letters.length;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    name.textContent = clipped(mid);
    if (fits()) low = mid;
    else high = mid;
  }
  name.textContent = clipped(low);
}

export function createWheel({ panel, anchor, select, changePage, paint, projectIcon, kind, chord, loading, empty, direction }) {
  const projects = kind === "projects", effort = kind === "effort";
  panel.className = "t3p-switch-wheel" + (kind === "models" ? " t3p-model-wheel" : "");
  const ring = element("div", undefined, "t3p-wheel-ring");
  ring.setAttribute("role", "listbox");
  ring.setAttribute("aria-label", panel.getAttribute("aria-label"));
  const hub = element("div", undefined, "t3p-wheel-hub");
  hub.setAttribute("aria-live", "polite");
  const foot = element("div", undefined, "t3p-wheel-help");
  const pages = element("div", undefined, "t3p-wheel-pages");
  const hint = element("span");
  foot.append(pages, hint);
  panel.append(ring, hub, foot);
  document.body.append(panel);

  const narrow = innerWidth < 356 || innerHeight < (effort ? 504 : 422);
  panel.toggleAttribute("data-compact", narrow);
  const movement = effort ? `Scroll ${direction} to increase` : projects ? "Scroll  ·  N No project" : "1–9 pick  ·  ← → or scroll";
  hint.textContent = movement + (narrow ? "  ·  Esc cancels" : "  ·  Center or Esc cancels");
  let cx, cy, radius;
  let options = [], page = -1, previous;
  function position(count) {
    const size = Math.min(innerWidth - 24, innerHeight - (effort ? 176 : 96), count > 6 ? 492 : 420);
    panel.toggleAttribute("data-dense", !narrow && count > 6 && size < 420);
    radius = size / 2;
    cx = clamp(anchor?.x ?? innerWidth / 2, radius + 12, innerWidth - radius - 12);
    cy = clamp(anchor?.y ?? innerHeight / 2, radius + 12, innerHeight - radius - (effort ? 164 : 84));
    panel.style.setProperty("--wheel-size", size + "px");
    panel.style.left = (cx - radius) + "px";
    panel.style.top = (cy - radius) + "px";
  }
  position(0);
  hub.append(element("strong", loading));

  function layout(slots, nextPage) {
    page = nextPage;
    const start = page * PAGE_SIZE;
    const entries = slots.slice(start, start + PAGE_SIZE);
    const total = Math.ceil(slots.length / PAGE_SIZE);
    // Keep the hub in place when the last page has fewer entries.
    position(slots.length);
    pages.replaceChildren();
    if (total > 1 && changePage) {
      for (const direction of [-1, 1]) {
        const btn = element("button", direction < 0 ? "‹" : "›");
        btn.type = "button";
        btn.title = direction < 0 ? "Previous page (Page Up)" : "Next page (Page Down)";
        btn.setAttribute("aria-label", btn.title);
        btn.addEventListener("click", () => changePage(direction));
        pages.append(btn);
        if (direction < 0) pages.append(element("span", `${page + 1} / ${total}`));
      }
    }
    ring.replaceChildren();
    const graphic = document.createElementNS(NS, "svg");
    graphic.setAttribute("viewBox", "0 0 400 400");
    graphic.setAttribute("aria-hidden", "true");
    if (!narrow) ring.append(graphic);
    options = entries.map((entry, i) => {
      const option = element("div", undefined, "t3p-wheel-option");
      paint(option,entry);
      option.id = `t3p-${kind}-${start + i}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-disabled", String(!!entry.disabled));
      const current = entry.selected || entry.current;
      const slot = entry.slot && entry.slot <= 9 && !entry.disabled ? entry.slot : null;
      const detail = entry.provider || (projects ? (entry.pinned ? "Pinned" : "Project") : entry.lab.label);
      option.setAttribute("aria-label", [slot, entry.name, detail, current && "Current"].filter(Boolean).join(" · "));
      if (current) option.setAttribute("aria-current", "true");
      if (slot) option.setAttribute("aria-keyshortcuts", (projects ? "Control+Shift+" : effort ? "Alt+" : "Control+Alt+") + slot);
      option.title = option.getAttribute("aria-label");
      const angle = i * 360 / entries.length;
      const [x, y] = point(angle, 139);
      option.style.left = x / 4 + "%";
      option.style.top = y / 4 + "%";
      option.style.width = Math.min(30, 63 * Math.sin(Math.PI / Math.max(3, entries.length))) + "%";
      const label = element("span", undefined, "t3p-wheel-slot");
      if (projects) label.append(projectIcon(entry));
      if (slot) label.append(element("kbd", String(slot)));
      if (current) label.append(element("i", "✓"));
      option.append(label, element("strong", entry.name));
      if (entry.provider) option.append(element("small", entry.provider));
      const path = document.createElementNS(NS, "path");
      paint(path, entry);
      path.setAttribute("d", sector(angle, entries.length));
      path.toggleAttribute("data-disabled", !!entry.disabled);
      const activate = e => { if (!entry.disabled) select(start + i, e); };
      bindOption(path, activate);
      bindOption(option, activate);
      const arc = document.createElementNS(NS, "path");
      const half = 180/entries.length - 1.6;
      arc.setAttribute("d",`M${point(angle-half,192)} A192 192 0 ${entries.length === 1 ? 1 : 0} 1 ${point(angle+half,192)}`);
      arc.setAttribute("class","t3p-wheel-color");
      paint(arc,entry);
      if (entry.disabled) arc.style.opacity = ".35";
      graphic.append(path,arc);
      ring.append(option);
      if (!narrow) fitName(option.querySelector("strong"));
      return { option, path };
    });
  }

  function render(slots, index, active) {
    const nextPage = Math.floor(Math.max(0, index) / PAGE_SIZE);
    if (nextPage !== page || previous !== slots) {
      previous = slots;
      layout(slots, nextPage);
    }
    const entry = active && slots[index];
    hub.toggleAttribute("data-preview", !!entry);
    if (entry) paint(hub,entry);
    ring.removeAttribute("aria-activedescendant");
    options.forEach(({ option, path }, i) => {
      const highlighted = !!entry && page * PAGE_SIZE + i === index;
      option.setAttribute("aria-selected", String(highlighted));
      path.toggleAttribute("data-active", highlighted);
      if (highlighted) ring.setAttribute("aria-activedescendant", option.id);
      if (highlighted && narrow) option.scrollIntoView({ block:"nearest" });
    });
    if (!slots.length) {
      hub.replaceChildren(element("strong", empty));
      if (kind === "models") hub.append(element("small", "Star a model in the picker."));
      return;
    }
    const current = entry?.current || entry?.selected;
    const preview = panel.hasAttribute("data-dense") && entry?.provider ? entry.provider : "Preview";
    const title = entry ? entry.disabled ? "Unavailable" : current ? "Current" : preview : panel.getAttribute("aria-label");
    const name = entry ? entry.name : chord;
    const description = !entry ? "Move to preview" : entry.disabled || (current && !projects) ? "No change" :
      projects ? "Release to open" : effort ? "Release to apply" : "Release to switch";
    hub.replaceChildren(element("span", title), element("strong", name), element("small", description));
    hub.title = entry ? entry.name : "Move toward a choice and release. Return here to cancel.";
    const clipped = entry && hub.children[1].scrollHeight > hub.children[1].clientHeight;
    hint.textContent = clipped ? entry.name : movement + (narrow ? "  ·  Esc cancels" : "  ·  Center or Esc cancels");
  }

  function hit(x, y) {
    if (narrow) {
      const row = document.elementFromPoint(x,y)?.closest(".t3p-wheel-option");
      const i = row ? options.findIndex(({option}) => option === row) : -1;
      return i === -1 ? -1 : page * PAGE_SIZE + i;
    }
    const i = radialIndex(x - cx, y - cy, options.length, radius);
    return i < 0 ? -1 : page * PAGE_SIZE + i;
  }

  return { render, hit };
}
