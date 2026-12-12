import { findComposer } from "../composer.js";
import { isOtherTextField } from "../effortKeys.js";
import { popupOpen } from "../interactions.js";
import { findPropsUp } from "../react.js";
import { compactIcon } from "../icons.js";
import { toast } from "../styles.js";

// ThreadDetailsContext renders ThreadDetailsSection with this id; it is a code constant, not copy.
const CONTEXT_HEADING_ID = "thread-details-context-heading";
const MARK = "t3pCompact";
const COMPACT_SHORTCUT = "Shift+C";

function contextSections() {
  return [...document.querySelectorAll("section")].filter(
    (section) => findPropsUp(section, (p) => p.headingId === CONTEXT_HEADING_ID, 3) !== null,
  );
}

function onCompactKeyDown(event) {
  if (event.defaultPrevented || event.repeat || event.isComposing) return;
  if (!event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.key.toLowerCase() !== "c") return;
  const target = event.target;
  if (isOtherTextField(target) || target?.closest?.(
    ".xterm, [data-terminal], [role='textbox'], [data-keybinding-capture], .cm-editor, .monaco-editor, .CodeMirror, .ace_editor, [data-code-editor], .t3p-notes",
  )) return;
  const scope = target?.closest?.("[role='dialog'], [role='menu']") ?? document;
  if (popupOpen(false, scope) || document.querySelector("[data-t3p-carousel], [data-t3p-effort-carousel]")) return;
  const button = [...scope.querySelectorAll("[data-t3p-compact] button:enabled")].find(
    (candidate) => candidate.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  );
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  button.click();
}

function render(row) {
  const button = row.querySelector("button");
  const hint = row.querySelector(".t3p-hint");
  const composer = findComposer();
  const props = composer?.props;
  const disabled = !props || !!props.compactDisabled || !!props.compactThreadUnavailable || !!row.dataset.pending;
  const hintText = !props ? "Open a thread to compact it." : !disabled || row.dataset.pending ? "" :
    props.isSendBusy || props.phase === "running" || props.phase === "connecting" ? "Wait for the current turn to finish." :
    props.pendingApprovals?.length || props.pendingUserInputs?.length ? "Reply to the pending request first." :
    "Compaction is unavailable in this thread.";
  const title = hintText || "Summarize earlier messages to free context · Shift+C";
  // Write only on change: every write is a mutation the observer would answer with another sync.
  if (button.disabled !== disabled) button.disabled = disabled;
  if (hint.textContent !== hintText) hint.textContent = hintText;
  if (button.title !== title) button.title = title;
}

function build() {
  const row = document.createElement("div");
  row.className = "t3p-compact-row";
  row.dataset[MARK] = "";
  const hint = document.createElement("span");
  hint.className = "t3p-hint";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "t3p-btn";
  button.setAttribute("aria-keyshortcuts", COMPACT_SHORTCUT);
  const label = document.createElement("span");
  label.textContent = "Compact context";
  const key = document.createElement("kbd");
  key.setAttribute("aria-hidden", "true");
  key.textContent = COMPACT_SHORTCUT;
  button.append(compactIcon(), label, key);
  row.append(button, hint);
  button.addEventListener("click", async () => {
    const composer = findComposer();
    if (!composer || composer.props.compactDisabled || composer.props.compactThreadUnavailable || row.dataset.pending) return;
    // Use T3's native /compact handler. Guard fast repeated clicks until its busy state gets here.
    row.dataset.pending = "true";
    button.disabled = true;
    label.textContent = "Compacting…";
    try {
      const result = composer.props.onCompactContext();
      toast("Compacting context…");
      await result;
    } catch {
      toast("Couldn’t start compaction.");
    } finally {
      setTimeout(() => {
        if (!row.isConnected) return;
        delete row.dataset.pending;
        label.textContent = "Compact context";
        render(row);
      }, 600);
    }
  });
  return row;
}

export const compactButton = {
  id: "compact-button",
  title: "Compact button in the context popover",
  surfaces: ["web", "desktop"],
  sync() {
    let found = 0;
    for (const section of contextSections()) {
      found++;
      let row = section.querySelector(`[data-t3p-compact]`);
      if (!row) {
        row = build();
        section.append(row);
      }
      render(row);
    }
    if (found) window.addEventListener("keydown", onCompactKeyDown, true);
    else window.removeEventListener("keydown", onCompactKeyDown, true);
    return found > 0 ? "ok" : "idle";
  },
  stop() {
    window.removeEventListener("keydown", onCompactKeyDown, true);
    document.querySelectorAll("[data-t3p-compact]").forEach((row) => row.remove());
  },
};
