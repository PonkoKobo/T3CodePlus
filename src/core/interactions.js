import { findComposer } from "./composer.js";

const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"]';
// Editor gutters and line numbers often sit outside the editable text node.
const LOCAL = '.xterm, [data-terminal], [data-keybinding-capture], .t3p-notes, [data-t3p-repo-managed], [data-thread-details-card], ' +
  '.cm-editor, .CodeMirror, .monaco-editor, .ace_editor, [data-code-editor]';
const POPUPS = '.t3p-menu, .t3p-overlay, dialog[open], [role="dialog"]:not([aria-hidden="true"]), ' +
  '[data-context-menu="true"], [role="menu"], [popover]:popover-open, [data-slot$="-popup"][data-open]';

// A picker opened silently by a switcher belongs to the gesture that opened it.
export function popupOpen(allowPicker = false, ownPanel = null) {
  for (const el of document.querySelectorAll(POPUPS)) {
    if (el === ownPanel || !el.getClientRects().length || el.closest("[inert], [hidden], [aria-hidden='true']")) continue;
    if ((allowPicker || document.documentElement.hasAttribute("data-t3p-effort-silent")) &&
        (el.closest("[data-model-picker-content]") || el.querySelector("[data-model-picker-content]"))) continue;
    if (document.documentElement.hasAttribute("data-t3p-project-silent") &&
        el.matches('[data-slot="combobox-popup"]')) continue;
    return true;
  }
  return false;
}

export function shortcutBlocked(event, allowPicker = false) {
  const target = event.target;
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.getModifierState?.("AltGraph")) return true;
  if (target?.closest?.(LOCAL)) return true;
  if (allowPicker && target?.closest?.("[data-model-picker-content]")) return popupOpen(true);
  if (target?.closest?.(EDITABLE) && !target.closest("[data-chat-composer-form] .ProseMirror[contenteditable='true']")) return true;
  return popupOpen(allowPicker);
}

// Wheel ownership follows the pointer even when the composer retains keyboard focus.
export function switchWheelAllowed(event, panel) {
  if (event.defaultPrevented || event.getModifierState?.("AltGraph") || (!event.deltaY && !event.deltaX)) return false;
  const target = event.target;
  if (!target?.closest || popupOpen()) return false;
  if (panel?.contains(target)) return true;
  if (target.closest(EDITABLE + ", " + LOCAL + ', [role="listbox"], [data-model-picker-content], [data-chat-composer-form], .t3p-carousel, [data-t3p-carousel]')) return false;
  const chat = target.closest("[data-chat-column]");
  if (chat) return !chat.closest("[inert]");
  // Older builds don't mark the chat column. Only accept the workspace enclosing its composer.
  const workspace = target.closest('[data-slot="sidebar-inset"], main');
  return !document.querySelector("[data-chat-column]") && !!workspace?.querySelector("[data-chat-composer-form]");
}

export function wheelStep(state, event) {
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (!delta) return 0;
  if (event.timeStamp - state.wheelTime > 250 || Math.sign(delta) !== Math.sign(state.wheelSum)) state.wheelSum = 0;
  state.wheelTime = event.timeStamp;
  state.wheelSum += event.deltaMode ? Math.sign(delta) * 40 : delta;
  if (Math.abs(state.wheelSum) < 40) return 0;
  state.wheelSum = 0;
  return Math.sign(delta);
}

// Directions are previewed until the chord is released. A click must finish on the same option.
export function bindOption(item, choose) {
  let press;
  item.addEventListener("pointerdown", event => {
    press = event.button === 0 && event.isPrimary ? { x:event.clientX, y:event.clientY } : null;
    if (press) event.preventDefault();
  });
  item.addEventListener("pointercancel", () => { press = null; });
  item.addEventListener("click", event => {
    const start = press;
    press = null;
    if (event.button || (event.detail && (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 7))) return;
    if (item.getAttribute("aria-disabled") !== "true") choose(event);
  });
}

export function trapTab(event, root) {
  if (event.key !== "Tab" || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
  const options = [...root.querySelectorAll("button, input, textarea, select, a[href], [tabindex]")]
    .filter(el => el.tabIndex >= 0 && !el.disabled && !el.closest("[inert], [hidden]") && el.getClientRects().length);
  const i = options.indexOf(document.activeElement);
  if (i < 0 || (event.shiftKey ? i === 0 : i === options.length - 1)) {
    event.preventDefault();
    options.at(event.shiftKey ? -1 : 0)?.focus();
  }
}

// T3 may reuse the same ProseMirror DOM across chats. Check the logical target too.
export function composerScope(editor) {
  const identity = () => {
    const found = findComposer();
    if (!editor?.isConnected || found?.editor !== editor) return null;
    const { environmentId, activeThreadId, draftId, activeProjectId } = found.props;
    return JSON.stringify([location.href, environmentId, activeThreadId, draftId, activeProjectId]);
  };
  const initial = identity();
  return () => !!initial && identity() === initial;
}
