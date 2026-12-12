import { sidebarFolderOrders } from "../projectKeys.js";
import { findPropsUp } from "../react.js";
import { numbered, reorderPinnedProject } from "./projectSwitcher.js";

// The sidebar and the new-thread project picker edit the same Ctrl+Shift shortcut order.
//
// Upstream markup used: the sidebar is one flat flex column (`ul.flex.flex-col`). A project folder is
// `li[data-testid="sidebar-project-folder"]` holding `button[data-sidebar-row="folder:<projectKey>"]`,
// whose component props carry `group: { projectKey, pinned }`. The folder's thread rows follow it as
// sibling `li`s containing `[data-sidebar-parent="folder:<projectKey>"]`. The keys match the project
// picker's item values. Rows are only moved visually with CSS `order`; the DOM stays React's.

const FOLDER_LI = 'li[data-testid="sidebar-project-folder"]';
const ROW = 'button[data-sidebar-row^="folder:"]';
const ORDERED = "data-t3p-sidebar-order";
const SLOT = "data-t3p-folder-slot";
const GRIP = "[data-t3p-sidebar-project-grip]";
const DRAGGING = "data-t3p-sidebar-project-dragging";
const DROP_TARGET = "data-t3p-sidebar-project-drop";

let list = null;
let observer = null;
let listeners = null;
let applying = false;
let movableKeys = [];
let dragged = null;
let highlighted = null;

const folderKey = (li) => li.querySelector(ROW)?.dataset.sidebarRow.slice("folder:".length) ?? null;

function describe(child) {
  if (child.matches(FOLDER_LI)) {
    const key = folderKey(child);
    if (!key) return { folder: null, parent: null };
    const group = findPropsUp(child, (p) => p.group && p.group.projectKey === key && typeof p.group.pinned === "boolean", 6)?.group;
    const name = child.querySelector(`${ROW} > span.truncate`)?.textContent.trim() ?? key;
    return { folder: key, pinned: Boolean(group?.pinned), known: Boolean(group), name, el: child };
  }
  const parent = child.querySelector('[data-sidebar-parent^="folder:"]')?.dataset.sidebarParent.slice("folder:".length) ?? null;
  return { folder: null, parent };
}

function clearList(ul) {
  for (const el of ul?.querySelectorAll(`:scope > [${ORDERED}]`) ?? []) {
    el.style.order = "";
    el.removeAttribute(ORDERED);
  }
}

function clearSlots() {
  for (const el of document.querySelectorAll(`[${SLOT}]`)) el.removeAttribute(SLOT);
}

function showDropTarget(folder) {
  if (highlighted === folder) return;
  highlighted?.removeAttribute(DROP_TARGET);
  highlighted = folder;
  highlighted?.setAttribute(DROP_TARGET, "");
}

function endDrag() {
  dragged?.removeAttribute(DRAGGING);
  dragged = null;
  showDropTarget(null);
}

function moveProject(key, target) {
  if (target >= 0 && target < movableKeys.length && reorderPinnedProject(movableKeys, key, target)) apply();
}

function dragTarget(event) {
  const folder = event.target.closest(FOLDER_LI);
  return folder !== dragged && folder?.parentElement === list && folder.querySelector(GRIP) ? folder : null;
}

function dragOver(event) {
  if (!dragged) return;
  const folder = dragTarget(event);
  showDropTarget(folder);
  if (!folder) return;
  event.preventDefault();
  event.stopPropagation();
  event.dataTransfer.dropEffect = "move";
}

function drop(event) {
  if (!dragged) return;
  const folder = dragTarget(event);
  const key = folderKey(dragged);
  endDrag();
  if (!folder) return;
  event.preventDefault();
  event.stopPropagation();
  moveProject(key, movableKeys.indexOf(folderKey(folder)));
}

function syncGrip(folder, name, slot) {
  let grip = folder.querySelector(GRIP);
  if (!slot) {
    if (dragged === folder) endDrag();
    grip?.remove();
    return;
  }
  if (!grip) {
    grip = document.createElement("button");
    grip.type = "button";
    grip.draggable = true;
    grip.dataset.t3pSidebarProjectGrip = "";
    grip.textContent = "⠿";
    grip.title = "Drag to reorder · ↑ / ↓ when focused";
    grip.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown");
    for (const type of ["pointerdown", "mousedown", "click"]) {
      grip.addEventListener(type, (event) => event.stopPropagation());
    }
    grip.addEventListener("dragstart", (event) => {
      event.stopPropagation();
      const header = folder.querySelector(ROW);
      if (!header || !event.dataTransfer) {
        event.preventDefault();
        return;
      }
      endDrag();
      event.dataTransfer.setData("application/x-t3p-project", "move");
      event.dataTransfer.effectAllowed = "move";
      const { left, top } = header.getBoundingClientRect();
      event.dataTransfer.setDragImage(header, event.clientX - left, event.clientY - top);
      dragged = folder;
      folder.setAttribute(DRAGGING, "");
    });
    grip.addEventListener("dragend", endDrag);
    grip.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const key = folderKey(folder);
      const index = movableKeys.indexOf(key);
      if (index < 0) return;
      event.preventDefault();
      event.stopPropagation();
      moveProject(key, index + (event.key === "ArrowUp" ? -1 : 1));
    });
    folder.append(grip);
  }
  const label = `Reorder ${name} · position ${slot}`;
  if (grip.getAttribute("aria-label") !== label) grip.setAttribute("aria-label", label);
}

function unbind() {
  listeners?.abort();
  observer?.disconnect();
  listeners = null;
  observer = null;
  endDrag();
  movableKeys = [];
  clearList(list);
  for (const grip of list?.querySelectorAll(GRIP) ?? []) grip.remove();
  clearSlots();
  list = null;
}

function apply() {
  if (!list?.isConnected || applying) return;
  applying = true;
  try {
    const children = [...list.children];
    const rows = children.map(describe);
    const folders = rows.filter((r) => r.folder);
    // Without the pin state (a changed upstream layout) there is nothing safe to do.
    if (!folders.length || folders.some((f) => !f.known)) {
      clearList(list);
      clearSlots();
      movableKeys = [];
      endDrag();
      for (const grip of list.querySelectorAll(GRIP)) grip.remove();
      return;
    }
    if (dragged && !list.contains(dragged)) endDrag();
    if (highlighted && !list.contains(highlighted)) showDropTarget(null);
    const { slots } = numbered(folders.map(({ folder, name, pinned }) => ({ key: folder, name, pinned })));
    const slotByKey = new Map(slots.map((s) => [s.key, s.slot]));
    const keys = slots.map((s) => s.key);
    const { orders, reorderable } = sidebarFolderOrders(rows, keys);
    movableKeys = reorderable ? keys : [];
    for (const f of folders) {
      const label = f.el.querySelector(`${ROW} > span.truncate`);
      const slot = slotByKey.get(f.folder);
      syncGrip(f.el, f.name, reorderable ? slot : null);
      if (!label) continue;
      if (slot && slot <= 9) {
        if (label.getAttribute(SLOT) !== String(slot)) label.setAttribute(SLOT, String(slot));
      } else if (label.hasAttribute(SLOT)) label.removeAttribute(SLOT);
    }
    children.forEach((child, i) => {
      const order = orders?.[i] ?? null;
      if (order === null) {
        if (child.hasAttribute(ORDERED)) {
          child.style.order = "";
          child.removeAttribute(ORDERED);
        }
      } else if (child.getAttribute(ORDERED) !== String(order)) {
        child.style.order = String(order);
        child.setAttribute(ORDERED, String(order));
      }
    });
  } finally {
    applying = false;
  }
}

function watch(ul) {
  if (list === ul) return;
  unbind();
  list = ul;
  listeners = new AbortController();
  const options = { signal: listeners.signal };
  ul.addEventListener("dragover", dragOver, options);
  ul.addEventListener("drop", drop, options);
  ul.addEventListener("dragleave", (event) => {
    if (highlighted && !highlighted.contains(event.relatedTarget)) showDropTarget(null);
  }, options);
  // Re-apply in the same task React adds or moves rows, before the browser paints them out of place.
  observer = new MutationObserver(apply);
  observer.observe(ul, { childList: true });
}

export const sidebarProjectOrder = {
  id: "sidebar-project-order",
  title: "Drag pinned projects in the sidebar to reorder their Ctrl+Shift shortcuts",
  surfaces: ["web", "desktop"],
  sync() {
    const ul = document.querySelector(FOLDER_LI)?.parentElement ?? null;
    if (!ul) {
      if (list) unbind();
      return "idle";
    }
    watch(ul);
    // Pins and the saved order can change without the list changing (picker drag, pin toggle).
    apply();
    return "ok";
  },
  stop: unbind,
};
