import { addToComposer, findComposer } from "../composer.js";
import { svgIcon } from "../icons.js";
import { toast } from "../styles.js";
import { readEditableAnnotation, saveEditableAnnotation } from "./reopen.js";
import { annotatedName, draftImage, draftImages, updateDraftImage } from "./draft.js";

import { composerScope, trapTab } from "../interactions.js";
import { defaultInk, imageSampler, inkPalette } from "./colors.js";
import { badgeTextColor, onStroke, translated, wheelPixels } from "./geometry.js";

const DISMISS_WINDOW_MS = 2000;
const CLICK_SLOP_PX = 6;
const TOOLS = [
  { id:"pan", label:"Pan", key:"h", path:"M7 13V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v8c0 4-2 6-6 6h-1c-3 0-4-1-6-4l-3-5a1.6 1.6 0 0 1 2.5-2Z",
    hint:"Drag to pan or move a mark · Scroll to navigate · Ctrl/⌘ + scroll to zoom" },
  { id:"pin", label:"Comment", key:"n", path:"M20 14a3 3 0 0 1-3 3h-5l-5 4v-4a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3Z",
    hint:"Click to add a numbered comment · Enter to save · Shift+Enter for a new line" },
  { id:"arrow", label:"Arrow", key:"a", path:"M5 19 19 5m-8 0h8v8", hint:"Drag toward the detail you want to point out · Hold Space to pan" },
  { id:"box", label:"Box", key:"b", path:"M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z", hint:"Drag around an area to add a numbered box · Hold Space to pan" },
  { id:"pen", label:"Pen", key:"p", path:"M3 16c5-7 8-11 10-11 4 0-5 11-5 14 0 2 7-7 10-7 2 0 0 3 1 4 1 1 2 0 3-1",
    hint:"Draw freehand without numbering · Hold Space to pan" },
  { id:"pick", label:"Pick", key:"i", path:"m14 5 2 2 3-3a2 2 0 1 1 3 3l-3 3 2 2-2 2-9-9 2-2 2 2ZM12 7l-8 8-1 5 5-1 8-8",
    hint:"Click to sample the original image · Esc to return to the previous tool" },
];

async function loadImage(src) {
  // Drawing a cross-origin image taints the canvas and blocks export, so load it as a local blob.
  // The server's CORS policy admits the app's own origins.
  let url = src;
  let revoke = null;
  if (!src.startsWith("blob:") && !src.startsWith("data:")) {
    try {
      const response = await fetch(src, { credentials: "include" });
      if (!response.ok) throw new Error(String(response.status));
      url = URL.createObjectURL(await response.blob());
      revoke = url;
    } catch {
      url = src;
    }
  }
  const img = new Image();
  if (url === src) img.crossOrigin = "anonymous";
  try {
    // Load events, not img.decode(): decode() can stay pending forever in a background window.
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("image failed to load"));
      img.src = url;
    });
  } finally {
    if (revoke) setTimeout(() => URL.revokeObjectURL(revoke), 0);
  }
  return img;
}

async function loadBlobImage(blob) {
  const url = URL.createObjectURL(blob);
  try {
    return await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function loadForAnnotation(src, draftId) {
  const img = await loadImage(src);
  try {
    const saved = await readEditableAnnotation(img, draftId);
    if (saved) return { img: saved.original ? await loadBlobImage(saved.original) : img, saved };
  } catch {
    // Storage may be blocked, or the image may be readable only as a flat preview.
  }
  return { img };
}

function arrowHead(a, b, width) {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const head = width * 4.5;
  const offset = (turn, length) => ({
    x: b.x - length * Math.cos(angle + turn),
    y: b.y - length * Math.sin(angle + turn),
  });
  return { stem: offset(0, head * 0.6), left: offset(-0.45, head), right: offset(0.45, head) };
}

function drawArrow(ctx, a, b, width) {
  const { stem, left, right } = arrowHead(a, b, width);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(stem.x, stem.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(left.x, left.y);
  ctx.lineTo(right.x, right.y);
  ctx.closePath();
  ctx.fill();
}

const hasNumber = (mark) => mark.tool !== "pen";

function drawBadge(ctx, p, n, color, size) {
  const r = size;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r / 7);
  ctx.strokeStyle = "rgba(0,0,0,.65)";
  ctx.stroke();
  ctx.fillStyle = badgeTextColor(color);
  ctx.font = `600 ${Math.round(r * 1.15)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(n), p.x, p.y + r * 0.05, r * 1.7);
}

/** Where a shape's number badge sits: its start, nudged so it doesn't cover the mark. */
function badgePoint(shape, size) {
  if (shape.tool === "pin") return shape.points[0];
  const p = shape.points[0];
  return { x: p.x - size * 0.9, y: p.y - size * 0.9 };
}

/** Disposers of open or loading annotators, so the plus's stop() can close them. */
const live = new Set();
export function closeAllAnnotators() {
  for (const dispose of [...live]) dispose();
}

export async function openAnnotator({ src, name, context, edit }, beforeOpen, { loadTimeout, returnTo } = {}) {
  // Bind to the draft that was open when annotation started, not whichever is open at send time.
  const target = findComposer()?.editor ?? null;
  const attachment = draftImage(target, src, edit);
  const isCurrent = composerScope(target);
  const returnFocus = returnTo ?? document.activeElement;
  let cancelled = false;
  const cancelLoad = () => (cancelled = true);
  live.add(cancelLoad);
  let img, saved;
  let loadTimer;
  try {
    const loading = loadForAnnotation(src, attachment?.id);
    ({ img, saved } = loadTimeout ? await Promise.race([
      loading,
      new Promise((_, reject) => {
        loadTimer = setTimeout(() => reject(new Error("image load timed out")), loadTimeout);
      }),
    ]) : await loading);
    if (cancelled || (beforeOpen && !(await beforeOpen()))) return;
  } catch {
    if (!cancelled) toast("Couldn't open this image for annotation.");
    return;
  } finally {
    clearTimeout(loadTimer);
    live.delete(cancelLoad);
  }
  if (cancelled) return;
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const base = Math.max(W, H);
  const lineWidth = Math.max(3, Math.round(base / 320));
  const badge = Math.max(11, Math.round(base / 70));
  const margin = Math.max(Math.ceil(badge * 2.5), Math.round(base * 0.045));
  const boardWidth = W + margin * 2;
  const boardHeight = H + margin * 2;

  let shapes = saved?.shapes ?? [];
  let firstNumber = saved?.firstNumber ?? 1;
  let selected = null;
  const undoStack = [];
  const redoStack = [];
  let tool = "pan";
  let previousTool = tool;
  let space = false;
  let gesture = null;
  // 1 fits the whole image in the window; larger values zoom in and the board scrolls.
  let zoom = 1;
  let color = saved?.color ?? defaultInk;
  let drawing = null;

  const root = document.createElement("div");
  root.className = "t3p-overlay t3p-annotate";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", `Annotate ${name}`);
  root.innerHTML = `
    <div class="t3p-annotate-bar">
      <span class="t3p-annotate-title"></span>
      <span class="t3p-hint" role="status"></span>
      <button type="button" class="t3p-btn" data-act="copy" title="Copy a PNG with marks. Add to draft to include written notes.">Copy image</button>
      <button type="button" class="t3p-btn" data-act="cancel" title="Close (Esc or right-click the image)">Close</button>
    </div>
    <div class="t3p-stage">
      <div class="t3p-board"><canvas tabindex="0" aria-label="Image. H to pan, N to comment, A for arrow, B for box, P for pen, I to pick a color."></canvas></div>
      <div class="t3p-annotate-dock">
        <div class="t3p-annotate-tools">
          <div role="group" aria-label="Annotation tools" data-tool-group></div>
          <div role="group" aria-label="Ink colors" data-color-group></div>
          <label class="t3p-annotate-numbering" title="First editable mark number. Set this higher if the image already has numbered marks.">
            Start # <input type="number" data-first-number aria-label="First mark number" min="1" max="999" step="1">
          </label>
          <div role="group" aria-label="Edit marks">
            <button type="button" class="t3p-btn" data-act="undo" title="Undo (Ctrl/⌘+Z)" aria-keyshortcuts="Control+Z Meta+Z" disabled>Undo</button>
            <button type="button" class="t3p-btn" data-act="redo" title="Redo (Ctrl+Y or Ctrl/⌘+Shift+Z)" aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z" disabled>Redo</button>
            <button type="button" class="t3p-btn" data-act="remove" title="Delete selected mark (Delete)" aria-label="Delete selected mark" disabled>Delete</button>
            <button type="button" class="t3p-btn" data-act="clear" title="Clear all marks · Ctrl/⌘+Z to undo" disabled>Clear</button>
          </div>
          <div role="group" aria-label="Zoom">
            <button type="button" class="t3p-btn" data-act="zoom-out" title="Zoom out (Ctrl+scroll or Ctrl+−)" aria-label="Zoom out">−</button>
            <button type="button" class="t3p-btn" data-act="zoom-fit" title="Fit to window (Ctrl+0)">Fit</button>
            <button type="button" class="t3p-btn" data-act="zoom-in" title="Zoom in (Ctrl+scroll or Ctrl+=)" aria-label="Zoom in">+</button>
          </div>
        </div>
        <div class="t3p-annotate-composer">
          <ul class="t3p-mark-notes" aria-label="Numbered edits" hidden></ul>
          <div class="t3p-annotate-message">
            <textarea data-overall rows="1" aria-label="Overall note" placeholder="Describe edits (optional)"></textarea>
            <button type="button" class="t3p-send" data-act="send" title="Attach a PNG and notes to the current draft without sending (Ctrl/⌘+Enter)" aria-keyshortcuts="Control+Enter Meta+Enter">Add to draft <kbd>${/Mac/.test(navigator.platform) ? "⌘" : "Ctrl"} ↵</kbd></button>
          </div>
        </div>
      </div>
    </div>
    <div class="t3p-pop" role="group" hidden>
      <span class="t3p-mark-number" aria-hidden="true"></span>
      <textarea rows="2" placeholder="What should change here?"></textarea>
      <div class="t3p-pop-actions"><button type="button" data-pop-remove title="Delete this mark">Delete</button>
        <button type="button" data-pop-save class="t3p-btn" title="Save comment (Enter) · Shift+Enter for a new line">Done <kbd>↵</kbd></button></div>
    </div>
    <div class="t3p-discard" role="alertdialog" aria-modal="true" aria-label="Discard changes?" hidden>
      <div><strong>Discard changes?</strong>
        <p>Marks and notes you haven’t added to your draft will be lost.</p>
        <div><button type="button" data-keep class="t3p-btn">Keep editing</button>
        <button type="button" data-discard class="t3p-btn">Discard</button></div></div>
    </div>
    <div class="t3p-annotate-dismiss" role="status"></div>`;
  root.querySelector(".t3p-annotate-title").textContent = name;
  const tools = root.querySelector("[data-tool-group]");
  for (const { id, label, key, path } of TOOLS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "t3p-btn";
    button.dataset.tool = id;
    button.title = `${label} (${key.toUpperCase()})`;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-keyshortcuts", key);
    const text = document.createElement("span");
    text.textContent = label;
    const shortcut = document.createElement("kbd");
    shortcut.textContent = key.toUpperCase();
    button.append(svgIcon([path]), text, shortcut);
    tools.append(button);
  }
  const canvas = root.querySelector("canvas");
  canvas.width = boardWidth;
  canvas.height = boardHeight;
  canvas.style.setProperty("--board-width", `${boardWidth}px`);
  canvas.style.setProperty("--board-ratio", boardWidth / boardHeight);
  const ctx = canvas.getContext("2d");
  const board = root.querySelector(".t3p-board");
  const stage = root.querySelector(".t3p-stage");
  const dismissHint = root.querySelector(".t3p-annotate-dismiss");
  const notes = root.querySelector(".t3p-mark-notes");
  const numberInput = root.querySelector("[data-first-number]");
  numberInput.value = firstNumber;
  const overall = root.querySelector("[data-overall]");
  overall.value = saved?.overall ?? "";
  const message = overall.parentElement;
  const pop = root.querySelector(".t3p-pop");
  const popNum = pop.querySelector(".t3p-mark-number");
  const popText = pop.querySelector("textarea");
  const discard = root.querySelector(".t3p-discard");
  const hint = root.querySelector(".t3p-hint");
  const sampler = imageSampler(root, img);
  const palette = inkPalette(root, color, {
    setInk: ink => { color = ink; },
    recolor: ink => {
      if (selected && selected.color !== ink) replaceMark(selected, { ...selected, color:ink });
    },
    startPicking: () => selectTool("pick"),
  });
  let noteOpen = false;
  let editingNote = null;
  let visibleHeight;

  function render(target, left, top, marks, preview) {
    target.save();
    target.translate(-left, -top);
    target.drawImage(img, 0, 0, W, H);
    target.lineCap = "round";
    target.lineJoin = "round";
    function drawMark(s) {
      target.strokeStyle = s.color;
      target.fillStyle = s.color;
      target.lineWidth = lineWidth;
      const a = s.points[0];
      const b = s.points.at(-1);
      if (s.tool === "pen") {
        target.beginPath();
        s.points.forEach((p, i) => (i ? target.lineTo(p.x, p.y) : target.moveTo(p.x, p.y)));
        target.stroke();
      } else if (s.tool === "arrow") {
        drawArrow(target, a, b, lineWidth);
      } else if (s.tool === "box") {
        target.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      }
    }
    marks.forEach(drawMark);
    const numbered = marks.filter(hasNumber);
    numbered.forEach((s, i) => drawBadge(target, badgePoint(s, badge), firstNumber + i, s.color, badge));
    if (preview && preview.points.length > 1) {
      target.save();
      target.shadowColor = badgeTextColor(preview.color);
      target.shadowBlur = lineWidth;
      drawMark(preview);
      target.restore();
      if (hasNumber(preview)) {
        drawBadge(target, badgePoint(preview, badge), firstNumber + numbered.length, preview.color, badge);
      }
    }
    target.restore();
  }

  function paint() {
    ctx.clearRect(0, 0, boardWidth, boardHeight);
    const moving = gesture?.preview;
    render(ctx, -margin, -margin, moving ? shapes.map(s => s === gesture.mark ? moving : s) : shapes, drawing);
    const active = moving ?? selected;
    if (active?.tool === "pen") {
      ctx.save();
      ctx.translate(margin, margin);
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.beginPath();
      for (const point of active.points) ctx.lineTo(point.x, point.y);
      ctx.lineWidth = lineWidth + 4;
      ctx.strokeStyle = badgeTextColor(active.color);
      ctx.stroke();
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = active.color;
      ctx.stroke();
      ctx.restore();
    } else if (active) {
      const { x, y } = badgePoint(active, badge);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + margin, y + margin, badge * 1.22, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(2, badge / 5);
      ctx.strokeStyle = "#15161a";
      ctx.stroke();
      ctx.lineWidth /= 2;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.restore();
    }
  }

  function syncSelection() {
    const index = shapes.filter(hasNumber).indexOf(selected);
    palette.selection(selected, index < 0 ? -1 : firstNumber + index);
    root.querySelector("[data-act='remove']").disabled = !selected;
  }

  function selectMark(mark) {
    selected = mark;
    syncSelection();
    paint();
  }

  /** Keep the note by its mark and above the annotation controls. */
  function placeNote() {
    if (pop.hidden || !selected) return;
    const r = canvas.getBoundingClientRect();
    const frame = root.getBoundingClientRect();
    const scale = r.width / boardWidth;
    const p = badgePoint(selected, badge);
    const cx = r.left - frame.left + (p.x + margin) * scale;
    const cy = r.top - frame.top + (p.y + margin) * scale;
    const gap = badge * scale + 10;
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    let x = cx + gap;
    if (x + w > frame.width - 8) x = cx - gap - w;
    x = Math.min(frame.width - w - 8, Math.max(8, x));
    const boardRect = board.getBoundingClientRect();
    const noteHeightLimit = document.activeElement === popText ? visibleHeight : undefined;
    const bottom = Math.min((noteHeightLimit ?? frame.height) - 8, boardRect.bottom - frame.top);
    const top = Math.max(8, Math.min(boardRect.top - frame.top, bottom - h));
    // On phones there often isn't room beside the badge. Keep the point visible above or below it.
    const overlaps = x < cx + gap && x + w > cx - gap;
    const desired = !overlaps ? cy - 18 : cy + gap + h <= bottom ? cy + gap : cy - gap - h;
    const y = Math.max(top, Math.min(bottom - h, desired));
    pop.style.left = `${Math.round(x)}px`;
    pop.style.top = `${Math.round(y)}px`;
  }

  /** Show the note bubble for the selected mark, or hide it when there is none. */
  function syncNote({ focus = false } = {}) {
    notes.querySelector('[aria-expanded="true"]')?.setAttribute("aria-expanded", "false");
    const index = shapes.filter(hasNumber).indexOf(selected);
    if (!noteOpen || index < 0) {
      noteOpen = false;
      pop.hidden = true;
      return;
    }
    const row = notes.children[index].firstElementChild;
    row.setAttribute("aria-expanded", "true");
    updateNumber(popNum, index, selected.color);
    if (popText.value !== selected.note) popText.value = selected.note;
    popText.setAttribute("aria-label", `Note for mark ${firstNumber + index}`);
    pop.querySelector("[data-pop-remove]").setAttribute("aria-label", `Delete mark ${firstNumber + index}`);
    pop.hidden = false;
    if (focus) {
      // Scroll the notes list itself so opening a note cannot pan the viewport.
      const listRect = notes.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();
      const top = listRect.top + notes.clientTop;
      const bottom = top + notes.clientHeight;
      notes.scrollTop += Math.min(0, rowRect.top - top) || Math.max(0, rowRect.bottom - bottom);
    }
    placeNote();
    if (focus) popText.focus({ preventScroll: true });
  }

  function openNote(mark, created = false) {
    selectMark(mark);
    editingNote = created ? mark : null;
    noteOpen = true;
    syncNote({ focus: true });
  }

  function closeNote() {
    noteOpen = false;
    syncNote();
    canvas.focus({ preventScroll: true });
  }

  popText.addEventListener("input", () => {
    if (pop.hidden) return;
    // A single history entry per editing session keeps prior snapshots immutable.
    if (editingNote !== selected) {
      editingNote = { ...selected, note:popText.value };
      replaceMark(selected, editingNote);
    } else selected.note = popText.value;
    const row = notes.children[shapes.filter(hasNumber).indexOf(selected)].firstElementChild;
    updateNotePreview(row.lastElementChild, selected.note);
    placeNote();
  });
  overall.addEventListener("input", placeNote);
  numberInput.addEventListener("change", () => {
    if (numberInput.validity.valid && numberInput.value !== "") firstNumber = numberInput.valueAsNumber;
    numberInput.value = firstNumber;
    paint();
    syncMarks();
  });
  pop.querySelector("[data-pop-save]").addEventListener("click", closeNote);
  pop.querySelector("[data-pop-remove]").addEventListener("click", () => removeMark(selected));

  const touch = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  const viewport = window.visualViewport;
  let layoutHeight;
  let layoutWidth;
  let viewportFrame;

  function syncViewport() {
    viewportFrame = undefined;
    palette.place();
    if (touch) {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const unzoomed = !viewport || Math.abs(viewport.scale - 1) < 0.01;
      const viewportHeight = unzoomed ? Math.min(height, viewport?.height ?? height) : height;
      const active = document.activeElement;
      const typing = active === overall || active === popText;
      // Keep the layout at its pre-keyboard height through focus changes and keyboard dismissal.
      if (layoutWidth !== width || layoutHeight === undefined ||
          (!typing && (visibleHeight === undefined || viewportHeight >= layoutHeight - 1))) {
        layoutHeight = height;
      } else if (viewportHeight > layoutHeight) {
        layoutHeight = height;
      }
      layoutWidth = width;
      visibleHeight = viewportHeight < layoutHeight - 1 ? viewportHeight : undefined;
      root.style.setProperty("--annotate-height", `${layoutHeight}px`);
      // A browser can pan the visual viewport to reveal the focused field.
      const top = visibleHeight === undefined || !unzoomed ? 0 : (viewport?.offsetTop ?? 0);
      root.style.setProperty("--annotate-top", `${top}px`);
      const move = active === overall && visibleHeight !== undefined
        ? Math.max(0, message.parentElement.getBoundingClientRect().bottom - top - visibleHeight + 8)
        : 0;
      message.toggleAttribute("data-above-keyboard", move > 0);
      message.style.setProperty("--annotate-note-lift", `${move}px`);
    }
    placeNote();
  }

  function scheduleViewportSync() {
    viewportFrame ??= requestAnimationFrame(syncViewport);
  }

  function updateNumber(number, index, color) {
    number.textContent = String(firstNumber + index);
    number.style.background = color;
    number.style.color = badgeTextColor(color);
  }

  function updateNotePreview(preview, note) {
    const text = note.trim();
    preview.textContent = text || "Add note";
    preview.toggleAttribute("data-empty", !text);
  }

  function syncMarks() {
    syncSelection();
    root.querySelector("[data-act='undo']").disabled = undoStack.length === 0;
    root.querySelector("[data-act='redo']").disabled = redoStack.length === 0;
    root.querySelector("[data-act='clear']").disabled = shapes.length === 0;
    const numbered = shapes.filter(hasNumber);
    notes.hidden = numbered.length === 0;
    notes.replaceChildren(...numbered.map((mark, index) => {
      const item = document.createElement("li");
      const row = document.createElement("button");
      row.type = "button";
      row.setAttribute("aria-expanded", "false");
      const number = document.createElement("span");
      number.className = "t3p-mark-number";
      updateNumber(number, index, mark.color);
      const preview = document.createElement("span");
      preview.className = "t3p-mark-preview";
      updateNotePreview(preview, mark.note);
      row.append(number, preview);
      row.addEventListener("click", () => openNote(mark));
      item.append(row);
      return item;
    }));
    syncNote();
  }

  function editMarks(next, selection) {
    undoStack.push({ shapes, selected });
    redoStack.length = 0;
    shapes = next;
    selected = selection;
    paint();
    syncMarks();
  }

  function replaceMark(mark, next) {
    editMarks(shapes.map(s => s === mark ? next : s), next);
  }

  function removeMark(mark) {
    if (!mark) return;
    const remaining = shapes.filter((shape) => shape !== mark);
    editMarks(remaining, selected === mark ? null : selected);
    canvas.focus({ preventScroll: true });
  }

  function restoreMarks(from, to) {
    const state = from.pop();
    if (!state) return;
    to.push({ shapes, selected });
    ({ shapes, selected } = state);
    paint();
    syncMarks();
    canvas.focus({ preventScroll: true });
  }

  const fitButton = root.querySelector("[data-act='zoom-fit']");
  /** Zoom to `next`, keeping the image point under (clientX, clientY) where it is. */
  function setZoom(next, clientX, clientY) {
    next = Math.min(8, Math.max(1, Math.round(next * 100) / 100));
    if (next === zoom) return;
    const before = canvas.getBoundingClientRect();
    const b = board.getBoundingClientRect();
    const x = clientX ?? b.left + b.width / 2;
    const y = clientY ?? b.top + b.height / 2;
    const fx = (x - before.left) / before.width;
    const fy = (y - before.top) / before.height;
    zoom = next;
    canvas.style.setProperty("--zoom", zoom);
    const after = canvas.getBoundingClientRect();
    board.scrollLeft += after.left + fx * after.width - x;
    board.scrollTop += after.top + fy * after.height - y;
    fitButton.textContent = zoom === 1 ? "Fit" : `${Math.round(zoom * 100)}%`;
    syncZoom();
    placeNote();
  }
  function syncZoom() {
    root.querySelector("[data-act='zoom-out']").disabled = zoom <= 1;
    root.querySelector("[data-act='zoom-in']").disabled = zoom >= 8;
    fitButton.disabled = zoom === 1;
  }
  // Non-passive so Ctrl+wheel zooms the image instead of the whole app window.
  board.addEventListener(
    "wheel",
    (e) => {
      e.stopPropagation();
      if (gesture || sending) { e.preventDefault(); return; }
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setZoom(zoom * Math.exp(-wheelPixels(e, board.clientHeight) * 0.002), e.clientX, e.clientY);
        return;
      }
      // When only the width overflows, a plain wheel scrolls left and right.
      const wide = board.scrollWidth > board.clientWidth;
      const tall = board.scrollHeight > board.clientHeight;
      if (wide && !tall && !e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        board.scrollLeft += wheelPixels(e, board.clientWidth);
      }
    },
    { passive: false },
  );
  board.addEventListener("scroll", placeNote, { passive: true });

  function updateCursor() {
    canvas.style.cursor = gesture?.kind === "pan" ? "grabbing" : space || tool === "pan" ? "grab" : "crosshair";
    if (space || tool !== "pick") sampler.hide();
  }
  function selectTool(id) {
    if (gesture) return;
    if (id === "pick" && tool !== id) previousTool = tool;
    tool = id;
    palette.close();
    if (noteOpen) closeNote();
    hint.textContent = TOOLS.find(t => t.id === id).hint;
    hint.title = hint.textContent;
    root.querySelectorAll("[data-tool]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === id));
    updateCursor();
    canvas.focus({preventScroll:true});
  }

  const toImage = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: Math.min(W + margin, Math.max(-margin, (e.clientX - r.left) * boardWidth / r.width - margin)),
      y: Math.min(H + margin, Math.max(-margin, (e.clientY - r.top) * boardHeight / r.height - margin)),
    };
  };

  function markAt(p) {
    const scale = boardWidth / canvas.getBoundingClientRect().width;
    const pin = shapes.findLast(shape => {
      if (!hasNumber(shape)) return false;
      const point = badgePoint(shape, badge);
      return Math.hypot(p.x-point.x, p.y-point.y) <= Math.max(badge*1.2, 11*scale);
    });
    return pin ?? (tool === "pan" ? shapes.findLast(s => onStroke(s, p, lineWidth/2 + 5*scale)) : null);
  }

  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 0 || !e.isPrimary || gesture || sending) return;
    e.preventDefault();
    canvas.focus({preventScroll:true});
    if (noteOpen) closeNote();
    const start = toImage(e);
    const mark = !space && tool !== "pick" ? markAt(start) : null;
    const kind = space ? "pan" : mark ? "move" : tool === "pan" || tool === "pick" || tool === "pin" ? tool : "draw";
    canvas.setPointerCapture(e.pointerId);
    gesture = {
      kind, mark, start, id:e.pointerId, x:e.clientX, y:e.clientY,
      left:board.scrollLeft, top:board.scrollTop, dragged:false,
    };
    if (kind === "draw") drawing = { tool, color, points:[start], note:"" };
    if (kind === "move") selectMark(mark);
    if (kind === "pan" && !space) selectMark(null);
    if (kind === "pick") sampler.show(e, start);
    updateCursor();
  });

  function updateGesture(e) {
    const g = gesture;
    const dx = e.clientX-g.x, dy = e.clientY-g.y;
    g.dragged ||= Math.hypot(dx,dy) >= CLICK_SLOP_PX;
    if (g.kind === "pan") {
      board.scrollLeft = g.left-dx;
      board.scrollTop = g.top-dy;
      return;
    }
    const p = toImage(e);
    if (g.kind === "pick") sampler.show(e,p);
    if (g.kind === "move" && g.dragged) {
      g.preview = translated(g.mark, {x:p.x-g.start.x, y:p.y-g.start.y}, W,H,margin,badge);
      paint();
    }
    if (!drawing) return;
    if (drawing.tool === "pen") {
      const last = drawing.points.at(-1);
      if (last.x !== p.x || last.y !== p.y) drawing.points.push(p);
    } else drawing.points[1] = p;
    paint();
  }

  canvas.addEventListener("pointermove", e => {
    if (gesture) {
      if (gesture.id === e.pointerId) updateGesture(e);
      return;
    }
    updateCursor();
    if (!space && tool === "pick") sampler.show(e,toImage(e));
    else if (!space && markAt(toImage(e))) canvas.style.cursor = tool === "pan" ? "move" : "pointer";
  });
  canvas.addEventListener("pointerleave", sampler.hide);
  canvas.addEventListener("pointerup", e => {
    if (gesture?.id !== e.pointerId) return;
    updateGesture(e);
    const g = gesture;
    const stroke = drawing;
    gesture = drawing = null;
    updateCursor();
    if (g.kind === "pan") return;
    if (g.kind === "move") {
      if (g.preview && g.preview !== g.mark) replaceMark(g.mark, g.preview);
      else if (!g.dragged && hasNumber(g.mark)) openNote(g.mark);
      else paint();
      return;
    }
    if (g.kind === "pick") {
      const hex = sampler.sample(toImage(e));
      sampler.hide();
      if (!hex) return toast("Pick a visible pixel inside the image.");
      selectTool(previousTool);
      palette.choose(hex);
      palette.open();
      return;
    }
    if (g.kind === "pin" && g.dragged) return;
    const mark = stroke ?? {tool:"pin", color, points:[g.start], note:""};
    if (stroke) {
      const a = stroke.points[0], b = stroke.points.at(-1);
      if (Math.hypot(b.x-a.x,b.y-a.y) < lineWidth*2 && stroke.points.length < 3) return paint();
    }
    // Keep the badge visible even if the user started on the very edge of the margin.
    const placed = translated(mark, {x:0,y:0}, W,H,margin,badge);
    editMarks([...shapes,placed], placed);
    if (hasNumber(placed)) openNote(placed, true);
  });
  function cancelGesture(e) {
    if (!gesture || (e?.pointerId != null && gesture.id !== e.pointerId)) return;
    const { id } = gesture;
    gesture = drawing = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    sampler.hide();
    updateCursor();
    paint();
  }
  canvas.addEventListener("pointercancel", cancelGesture);
  canvas.addEventListener("lostpointercapture", cancelGesture);

  async function exportBlob() {
    // Keep the source dimensions unless a mark or number needs part of the drawing margin.
    let left = 0;
    let top = 0;
    let right = W;
    let bottom = H;
    function include({ x, y }, radius) {
      left = Math.min(left, x - radius);
      top = Math.min(top, y - radius);
      right = Math.max(right, x + radius);
      bottom = Math.max(bottom, y + radius);
    }
    for (const shape of shapes) {
      if (shape.tool === "arrow") {
        const [a, b] = shape.points;
        const head = arrowHead(a, b, lineWidth);
        include(a, lineWidth / 2);
        include(head.stem, lineWidth / 2);
        include(b, 0);
        include(head.left, 0);
        include(head.right, 0);
      } else if (shape.tool !== "pin") {
        for (const point of shape.points) include(point, lineWidth / 2);
      }
      if (hasNumber(shape)) include(badgePoint(shape, badge), badge + Math.max(1, badge / 7) / 2);
    }
    left = Math.max(-margin, Math.floor(left));
    top = Math.max(-margin, Math.floor(top));
    right = Math.min(W + margin, Math.ceil(right));
    bottom = Math.min(H + margin, Math.ceil(bottom));
    const output = new OffscreenCanvas(right - left, bottom - top);
    render(output.getContext("2d"), left, top, shapes);
    return output.convertToBlob({ type: "image/png" });
  }

  function snapshot() {
    return { shapes: structuredClone(shapes), firstNumber, color, overall: overall.value };
  }

  async function rememberExport(blob, annotation, draftId) {
    if (!annotation.shapes.length && !draftId) return true;
    try {
      if (!annotation.shapes.length) {
        await saveEditableAnnotation(await loadBlobImage(blob), annotation, draftId);
        return true;
      }
      let original = saved?.original;
      if (!original) {
        const source = new OffscreenCanvas(W, H);
        source.getContext("2d").drawImage(img, 0, 0, W, H);
        original = await source.convertToBlob({ type: "image/png" });
      }
      if (!original) return false;
      await saveEditableAnnotation(await loadBlobImage(blob), { ...annotation, original }, draftId);
      return true;
    } catch {
      return false;
    }
  }

  function noteText(fileName) {
    const lines = [];
    const intro = overall.value.trim();
    const marked = shapes.filter(hasNumber).map((s, i) => ({ n: firstNumber + i, note: s.note.trim() })).filter((s) => s.note);
    if (!intro && marked.length === 0) return "";
    lines.push(marked.length ? `Annotated ${fileName} (numbers match the marks on the image):` : `Annotated ${fileName}:`);
    if (intro) lines.push(intro);
    // "Mark N:" rather than "N." so the composer's Markdown list handling can't renumber skipped marks.
    marked.forEach((s) => lines.push(`- Mark ${s.n}: ${s.note}`));
    return lines.join("\n");
  }

  // Ink, current selection, pan and zoom are view preferences, not unsaved changes.
  const contentKey = () => JSON.stringify([shapes, firstNumber, overall.value]);
  const previousNotes = saved?.draftNotes ?? (saved ? noteText(name) : "");
  const drawingKey = () => JSON.stringify([firstNumber, shapes.map(({ note, ...mark }) => mark)]);
  const initialDrawing = drawingKey();
  let clean = contentKey();
  let closed = false;
  let sending = false;
  let backdropPress;
  let dismissTimer;
  const isBackdrop = (element) => element === root || element === stage || element === board;

  function resetDismiss() {
    if (dismissTimer === undefined) return;
    clearTimeout(dismissTimer);
    dismissTimer = undefined;
    dismissHint.textContent = "";
  }

  const close = ({ restoreFocus = true } = {}) => {
    if (closed) return;
    closed = true;
    resetDismiss();
    live.delete(close);
    root.remove();
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("keyup", releaseSpace, true);
    window.removeEventListener("blur", resetGesture);
    window.removeEventListener("resize", scheduleViewportSync);
    viewport?.removeEventListener("resize", scheduleViewportSync);
    viewport?.removeEventListener("scroll", scheduleViewportSync);
    if (viewportFrame !== undefined) cancelAnimationFrame(viewportFrame);
    if (restoreFocus) {
      if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
      else if (isCurrent()) target.focus({ preventScroll: true });
    }
  };
  live.add(close);

  function lockControls(locked) {
    for (const el of root.children) if (el !== discard) el.inert = locked;
  }
  function requestClose() {
    if (sending || gesture || closed) return;
    if (contentKey() === clean) return close();
    resetDismiss();
    palette.close();
    sampler.hide();
    discard.hidden = false;
    lockControls(true);
    discard.querySelector("[data-keep]").focus({preventScroll:true});
  }
  function keepEditing() {
    discard.hidden = true;
    lockControls(false);
    (noteOpen ? popText : canvas).focus({preventScroll:true});
  }
  discard.querySelector("[data-keep]").onclick = keepEditing;
  discard.querySelector("[data-discard]").onclick = () => close();

  async function act(action) {
    if (closed || gesture || sending || !discard.hidden) return;
    if (action === "undo") {
      restoreMarks(undoStack, redoStack);
    } else if (action === "redo") {
      restoreMarks(redoStack, undoStack);
    } else if (action === "remove") {
      removeMark(selected);
    } else if (action === "clear") {
      if (shapes.length === 0) return;
      editMarks([], null);
      canvas.focus({ preventScroll: true });
    } else if (action === "zoom-in") {
      setZoom(zoom * 1.25);
    } else if (action === "zoom-out") {
      setZoom(zoom / 1.25);
    } else if (action === "zoom-fit") {
      setZoom(1);
    } else if (action === "cancel") {
      requestClose();
    } else if (action === "copy" || action === "send") {
      if (action === "send" && !isCurrent()) return toast("The original draft is no longer open. Copy the image instead.");
      sending = true;
      lockControls(true);
      root.setAttribute("aria-busy","true");
      const button = root.querySelector(`[data-act="${action}"]`);
      button.disabled = true;
      try {
        const annotation = snapshot();
        const blob = await exportBlob().catch(() => null);
        if (closed) return;
        if (!blob) return toast("This image couldn’t be exported. Check its size and access.");
        if (action === "copy") {
          await navigator.clipboard.write([new ClipboardItem({ "image/png":blob })]);
          const remembered = await rememberExport(blob, annotation);
          // Written notes aren't part of the PNG. Keep protecting them until added to a draft.
          if (!noteText(name)) clean = contentKey();
          return toast(!remembered ? "PNG copied. Editable marks couldn’t be saved locally."
            : noteText(name) ? "PNG copied. Add to draft to include written notes." : "Image copied.");
        }
        const fileName = annotatedName(name);
        const text = [context, noteText(fileName)].filter(Boolean).join("\n\n");
        if (!isCurrent()) return toast("The original draft is no longer open. Copy the image instead.");
        const file = new File([blob], fileName, { type:"image/png" });
        if (attachment) {
          const result = await updateDraftImage(target, attachment, file, previousNotes, text,
            () => !closed && isCurrent(), drawingKey() !== initialDrawing);
          if (closed) return;
          if (result === "conflict") return toast("The notes were edited in the draft. Your draft was left unchanged.");
          if (result === "partial") return toast("Image updated, but the draft changed. Your notes are still here.");
          if (result !== "ok") return toast("Couldn’t update the original attachment. Your edits are still here.");
          const remembered = await rememberExport(blob, { ...annotation, draftNotes:text }, attachment.id);
          if (closed) return;
          close();
          return toast(remembered ? "Draft updated." : "Draft updated. Editable marks couldn’t be saved locally.");
        }
        if (edit?.save) return toast("The original attachment isn’t available. Reopen it from the draft.");
        const before = new Set(draftImages(target).map(image => image.id));
        const landed = await addToComposer(target, { file, text, isCurrent:() => !closed && isCurrent() });
        if (closed) return;
        if (!landed.file) return toast("The draft didn’t accept the image. Try Copy image and paste it.");
        const added = draftImages(target).filter(image => !before.has(image.id) && image.name === fileName);
        const remembered = await rememberExport(blob, { ...annotation, draftNotes:landed.text ? text : "" },
          added.length === 1 ? added[0].id : undefined);
        if (closed) return;
        if (!landed.text) {
          try {
            await navigator.clipboard.writeText(text);
          } catch {
            return toast("Image added. Copy your notes from here before closing.");
          }
        }
        close({ restoreFocus:false });
        if (!landed.text) return toast("Image added. Your notes are on the clipboard for pasting.");
        toast(remembered ? "Added to draft." : "Added to draft. Editable marks couldn’t be saved locally.");
      } catch {
        toast(action === "copy" ? "Clipboard write was blocked. Try Add to draft." : "Couldn’t add to the draft. Your marks are still here.");
      } finally {
        sending = button.disabled = false;
        if (!closed) {
          lockControls(false);
          root.removeAttribute("aria-busy");
          canvas.focus({preventScroll:true});
        }
      }
    }
  }

  root.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    backdropPress = isBackdrop(e.target) ? { x: e.clientX, y: e.clientY } : undefined;
    if (!backdropPress) resetDismiss();
  }, true);
  root.addEventListener("pointercancel", () => {
    backdropPress = undefined;
    resetDismiss();
  });
  root.addEventListener("wheel", resetDismiss, { passive: true });
  root.addEventListener("contextmenu", (e) => {
    if (e.button !== 2) return;
    resetDismiss();
    if (e.target !== canvas && !isBackdrop(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    if (discard.hidden) requestClose();
  });
  root.addEventListener("click", (e) => {
    if (e.button || sending || !discard.hidden) return;
    const press = backdropPress;
    backdropPress = undefined;
    if (isBackdrop(e.target)) {
      e.stopPropagation();
      if (!gesture && press && Math.hypot(e.clientX - press.x, e.clientY - press.y) <= CLICK_SLOP_PX) {
        if (dismissTimer !== undefined) requestClose();
        else {
          dismissHint.textContent = "Click outside again to close";
          dismissTimer = setTimeout(resetDismiss, DISMISS_WINDOW_MS);
        }
      } else resetDismiss();
      return;
    }
    resetDismiss();
    const target = e.target.closest("button");
    if (!target) return;
    if (target.dataset.tool) selectTool(target.dataset.tool);
    else if (target.dataset.act) void act(target.dataset.act);
  });

  function releaseSpace(e) {
    if (e && e.key !== " ") return;
    space = false;
    updateCursor();
  }
  function resetGesture() {
    cancelGesture();
    releaseSpace();
    sampler.hide();
  }
  function onKey(e) {
    // While handing off to ProseMirror, only the synthetic paste may reach the draft.
    if (sending) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (!(e.target === window || e.target === document.body || e.target === document.documentElement || root.contains(e.target))) return;
    const typing = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
    resetDismiss();
    e.stopPropagation();
    if (e.isComposing || e.keyCode === 229) return;
    const key = e.key.toLowerCase();
    const command = e.ctrlKey || e.metaKey;
    if (e.key === "Tab") {
      trapTab(e, !discard.hidden ? discard : !palette.panel.hidden ? palette.panel : root);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      if (e.repeat) return;
      if (!discard.hidden) keepEditing();
      else if (gesture) cancelGesture();
      else if (!palette.panel.hidden) palette.close(true);
      else if (tool === "pick") selectTool(previousTool);
      else if (noteOpen) closeNote();
      else if (typing) canvas.focus({preventScroll:true});
      else requestClose();
      return;
    }
    if (!discard.hidden || gesture) return;
    if (!palette.panel.hidden) {
      if (palette.finishHex(e)) e.preventDefault();
      else if (!typing && key === "i" && !command && !e.altKey) selectTool("pick");
      return;
    }
    if (!typing && command && e.altKey && !e.shiftKey && (key === "arrowleft" || key === "arrowright")) {
      e.preventDefault();
      const i = TOOLS.findIndex(t => t.id === tool);
      selectTool(TOOLS[(i + (key === "arrowright" ? 1 : TOOLS.length - 1)) % TOOLS.length].id);
      return;
    }
    // Zoom the image, not the app window.
    if (command && !e.altKey && ["=", "+", "-", "_", "0"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "0") setZoom(1);
      else setZoom(e.key === "-" || e.key === "_" ? zoom / 1.25 : zoom * 1.25);
      return;
    }
    if (key === "enter" && command && !e.altKey) {
      e.preventDefault();
      if (!e.repeat) void act("send");
      return;
    }
    // Enter finishes a mark's note; Shift+Enter adds a line.
    if (key === "enter" && e.target === popText && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      closeNote();
      return;
    }
    if (key === "enter" && e.target === numberInput && !e.altKey) {
      e.preventDefault();
      canvas.focus({ preventScroll: true });
      return;
    }
    if (typing) return;
    if (command && !e.altKey && (key === "z" || (key === "y" && !e.shiftKey))) {
      e.preventDefault();
      void act(key === "y" || e.shiftKey ? "redo" : "undo");
      return;
    }
    if (command || e.altKey || e.shiftKey) return;
    if (key === " " && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      space = true;
      updateCursor();
      return;
    }
    if (key === "delete" || key === "backspace") {
      e.preventDefault();
      if (!e.repeat) removeMark(selected);
      return;
    }
    const t = TOOLS.find((x) => x.key === key);
    if (t) { e.preventDefault(); selectTool(t.id); }
  }
  // Window capture runs before the app's own shortcut listeners, so they stay quiet meanwhile.
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", releaseSpace, true);
  window.addEventListener("blur", resetGesture);
  window.addEventListener("resize", scheduleViewportSync);
  if (touch) {
    viewport?.addEventListener("resize", scheduleViewportSync);
    viewport?.addEventListener("scroll", scheduleViewportSync);
    root.addEventListener("focusin", scheduleViewportSync);
    root.addEventListener("focusout", scheduleViewportSync);
  }

  document.querySelector(".t3p-toast")?.remove();
  document.body.append(root);
  selectTool("pan");
  if (attachment) {
    const send = root.querySelector("[data-act='send']");
    send.firstChild.textContent = "Update draft ";
    send.title = "Replace this draft image and its notes without sending (Ctrl/⌘+Enter)";
  }
  if (!target) {
    const send = root.querySelector("[data-act='send']");
    send.disabled = true;
    send.title = "Open a chat draft to add this image. You can still copy it.";
  }
  syncZoom();
  paint();
  syncMarks();
  syncViewport();
}
