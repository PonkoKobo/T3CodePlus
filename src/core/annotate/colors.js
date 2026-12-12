import { toast } from "../styles.js";
import { normalizeHex } from "./geometry.js";

const INKS = ["#ff3b30", "#ff9433", "#ffcc00", "#34c759", "#0a84ff", "#bb86ff", "#ffffff", "#101114"];
export const defaultInk = INKS[0];

// The sampler only reads the source. Highlights, ink, badges and the dark margin never affect a pick.
export function imageSampler(root, image) {
  const loupe = document.createElement("div");
  loupe.className = "t3p-loupe";
  loupe.hidden = true;
  loupe.innerHTML = '<canvas width="9" height="9"></canvas><span></span>';
  root.append(loupe);
  const ctx = loupe.firstChild.getContext("2d", { willReadFrequently:true });
  function sample({x,y}) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= image.naturalWidth || y >= image.naturalHeight) return null;
    try {
      ctx.clearRect(0, 0, 9, 9);
      ctx.drawImage(image, x-4, y-4, 9, 9, 0, 0, 9, 9);
      const pixel = ctx.getImageData(4, 4, 1, 1).data;
      if (!pixel[3]) return null;
      return "#" + [...pixel.slice(0,3)].map(v => v.toString(16).padStart(2,"0")).join("");
    } catch { return null; }
  }
  function show(e, point) {
    const hex = sample(point);
    loupe.lastChild.textContent = hex?.toUpperCase() ?? "No color";
    loupe.hidden = false;
    const r = root.getBoundingClientRect();
    const x = e.clientX-r.left, y = e.clientY-r.top;
    const w = loupe.offsetWidth, h = loupe.offsetHeight;
    loupe.style.left = `${Math.max(0, x+20+w < r.width ? x+20 : x-20-w)}px`;
    loupe.style.top = `${Math.max(0, y+18+h < r.height ? y+18 : y-18-h)}px`;
  }
  return { sample, show, hide:() => { loupe.hidden = true; } };
}

export function inkPalette(root, initial, { setInk, recolor, startPicking }) {
  const container = root.querySelector("[data-color-group]");
  container.innerHTML = `<button class="t3p-btn" type="button" data-palette aria-expanded="false" aria-haspopup="dialog">
    <span></span><svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor"><path d="m2 4 4 4 4-4"/></svg></button>`;
  const trigger = container.firstElementChild;
  const panel = document.createElement("div");
  panel.className = "t3p-ink";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Ink color");
  panel.innerHTML = `<div><strong>Ink color</strong><button type="button" class="t3p-btn" data-pick>Pick from image <kbd>I</kbd></button></div>
    <div data-swatches></div>
    <div><input type="color" aria-label="Choose a custom ink color">
    <input type="text" maxlength="7" data-hex aria-label="Hex color" spellcheck="false" autocomplete="off">
    <button class="t3p-btn" type="button" data-copy-hex>Copy hex</button></div>
    <div role="status" hidden>Use a color like #0088FF</div>
    <button class="t3p-btn" type="button" data-recolor hidden></button>`;
  root.append(panel);
  const list = panel.querySelector("[data-swatches]");
  const picker = panel.querySelector("input[type=color]");
  const input = panel.querySelector("[data-hex]");
  const feedback = panel.querySelector("[role=status]");
  const apply = panel.querySelector("[data-recolor]");
  const copy = panel.querySelector("[data-copy-hex]");
  let color;
  for (const hex of INKS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "t3p-swatch";
    button.dataset.color = hex;
    button.title = hex.toUpperCase();
    button.setAttribute("aria-label", `Ink ${button.title}`);
    button.style.setProperty("--ink", hex);
    button.onclick = () => choose(hex);
    list.append(button);
  }
  function place() {
    if (panel.hidden) return;
    const anchor = trigger.getBoundingClientRect();
    const frame = root.getBoundingClientRect();
    const x = anchor.left - frame.left + (anchor.width - panel.offsetWidth)/2;
    panel.style.left = `${Math.max(6, Math.min(x, frame.width-panel.offsetWidth-6))}px`;
    panel.style.top = `${Math.max(6, anchor.top-frame.top-panel.offsetHeight-10)}px`;
  }
  function choose(hex, typing = false) {
    feedback.hidden = !!hex;
    input.setAttribute("aria-invalid", String(!hex));
    apply.disabled = copy.disabled = !hex;
    if (hex) {
      color = hex;
      setInk(hex);
      picker.value = hex;
      if (!typing) input.value = hex.toUpperCase();
      trigger.firstElementChild.style.background = hex;
      trigger.title = `Ink color ${hex.toUpperCase()} · Pick from image (I)`;
      trigger.setAttribute("aria-label", trigger.title);
      for (const button of list.children) button.setAttribute("aria-pressed", button.dataset.color === hex);
    }
    place();
  }
  function close(refocus = false) {
    if (panel.hidden) return;
    panel.hidden = true;
    trigger.setAttribute("aria-expanded","false");
    if (refocus) trigger.focus({ preventScroll:true });
  }
  function open() {
    panel.hidden = false;
    trigger.setAttribute("aria-expanded","true");
    choose(color);
    (list.querySelector('[aria-pressed="true"]') ?? input).focus({preventScroll:true});
  }
  trigger.onclick = () => panel.hidden ? open() : close(true);
  picker.oninput = () => choose(picker.value);
  input.oninput = () => choose(normalizeHex(input.value), true);
  input.onfocus = () => input.select();
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(color.toUpperCase()); toast("Hex color copied."); }
    catch { input.select(); toast("Copy the selected hex value with Ctrl/⌘+C."); }
  };
  panel.querySelector("[data-pick]").onclick = () => { close(); startPicking(); };
  apply.onclick = () => { recolor(color); close(true); };
  root.addEventListener("pointerdown", e => {
    if (!panel.contains(e.target) && !trigger.contains(e.target)) close();
  }, true);
  choose(normalizeHex(initial) ?? defaultInk);
  return {
    panel, close, open, place, choose,
    selection(mark, index) {
      apply.hidden = !mark;
      apply.textContent = index >= 0 ? `Apply to mark ${index}` : "Apply to selected stroke";
      place();
    },
    finishHex(e) {
      if (e.target !== input || e.key !== "Enter") return false;
      if (normalizeHex(input.value)) close(true);
      return true;
    },
  };
}
