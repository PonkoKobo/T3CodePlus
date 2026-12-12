import { trapTab } from "../interactions.js";
import { findComposer } from "../composer.js";
import { composerHandle } from "../pickerDriver.js";
import { currentFiberOf, findPropsUp } from "../react.js";
import { toast } from "../styles.js";
import {
  BUDGET_KEY, clampBudget, effectiveBudget, formatTokens, guardsPrompt, overBudget, parseBudgets, sendsOnEnter,
} from "../contextBudget.js";

// Thread Details receives `usage: { providerInstanceId, model, contextWindow, ... }` from the thread
// view whether or not the panel is open. contextWindow is { usedTokens, maxTokens, autoCompactThreshold }.
const isUsageProps = (p) =>
  p.usage && typeof p.usage === "object" && "contextWindow" in p.usage && "providerInstanceId" in p.usage;
const CONTEXT_HEADING_ID = "thread-details-context-heading";
const FORM = "[data-chat-composer-form]";
const ROW = "[data-t3p-budget]";
const SEARCH_LIMIT = 40_000;
// Open @-mention, skill and slash menus; Enter picks an item there instead of sending.
const COMPOSER_MENU_ITEM = "[data-composer-item-id]";
// Upstream also sends on Enter from outside the editor when focus is on nothing interactive and no
// modal is open (its composer focus redirect). These mirror that check.
const INTERACTIVE = 'input,textarea,select,[contenteditable="true"],[contenteditable="plaintext-only"],' +
  '[role="textbox"],button,a[href],summary,audio[controls],video[controls],[role="application"],' +
  '[role="button"],[role="checkbox"],[role="menuitem"],[role="option"],[role="radio"],[role="switch"],[role="tab"]';
const OPEN_MODAL = '[role="dialog"][aria-modal="true"],[data-context-menu="true"],' +
  ["alert-dialog-popup", "command-dialog-popup", "dialog-popup", "sheet-popup", "menu-popup", "select-popup",
    "popover-popup", "combobox-popup", "autocomplete-popup"]
    .map((slot) => `[data-slot="${slot}"]:is([data-open],[data-ending-style])`).join(",");
const TRANSITION_SEND = "button[data-chat-composer-transition-actions]";

let active = false;
let bypass = false;
let dialog = null;
let watcher = 0;
let autoSend = 0;
let warnedNoUsage = false;
const snoozed = new Map();

function readBudgets() {
  try {
    return parseBudgets(localStorage.getItem(BUDGET_KEY));
  } catch {
    return parseBudgets(null);
  }
}

function writeBudgets(budgets) {
  try {
    localStorage.setItem(BUDGET_KEY, JSON.stringify(budgets));
    return true;
  } catch {
    toast("Could not save the budget; it lasts until the app reloads.");
    return false;
  }
}

/** The thread's usage props, searched outward from the composer through the current React tree. */
function findUsage(editor) {
  let fiber = currentFiberOf(editor);
  let from = null;
  let left = SEARCH_LIMIT;
  for (let depth = 0; fiber && depth < 150; depth++, from = fiber, fiber = fiber.return) {
    const stack = [fiber];
    while (stack.length) {
      const node = stack.pop();
      const props = node.memoizedProps;
      try {
        if (props && typeof props === "object" && isUsageProps(props)) return props.usage;
      } catch {
        // Someone else's getter threw; keep looking.
      }
      if (--left <= 0) return null;
      // `from` was searched on the previous step.
      for (let child = node.child; child; child = child.sibling) if (child !== from) stack.push(child);
    }
  }
  return null;
}

/** Everything the guard needs about the open thread, or null when there is no composer. */
function readThread() {
  const composer = findComposer();
  if (!composer) return null;
  const usage = findUsage(composer.editor);
  const window_ = usage?.contextWindow ?? null;
  const model = typeof usage?.model === "string" && usage.model ? usage.model : null;
  const budgets = readBudgets();
  const props = composer.props;
  const threadKey = JSON.stringify([props.environmentId ?? null, props.activeThreadId ?? null]);
  const { budget, source } = effectiveBudget(budgets, {
    model,
    thread: props.activeThreadId ? threadKey : null,
    maxTokens: window_?.maxTokens,
    autoCompactThreshold: window_?.autoCompactThreshold,
  });
  return {
    composer, props, budgets, budget, source, model, threadKey,
    used: typeof window_?.usedTokens === "number" ? window_.usedTokens : null,
    max: typeof window_?.maxTokens === "number" && window_.maxTokens > 0 ? window_.maxTokens : null,
  };
}

/** T3's "send with" setting (enter, mod-enter, mod-enter-multiline), read from the thread view. */
function readSendShortcut(editor) {
  const pick = (value) => {
    for (const v of [value, Array.isArray(value) ? value[0] : null]) {
      if (v && typeof v === "object" && typeof v.sendShortcut === "string" && "followUpBehavior" in v) return v.sendShortcut;
    }
    return null;
  };
  let fiber = currentFiberOf(editor);
  for (let depth = 0; fiber && depth < 200; depth++, fiber = fiber.return) {
    try {
      let hook = fiber.memoizedState;
      for (let i = 0; hook && typeof hook === "object" && "next" in hook && i < 3000; i++, hook = hook.next) {
        const found = pick(hook.memoizedState);
        if (found) return found;
      }
      for (let ctx = fiber.dependencies?.firstContext; ctx; ctx = ctx.next) {
        const found = pick(ctx.memoizedValue);
        if (found) return found;
      }
    } catch {
      // Keep looking further up.
    }
  }
  return null;
}

function promptText(editor) {
  const context = composerHandle()?.handle.getSendContext?.();
  return typeof context?.prompt === "string" ? context.prompt : editor.textContent ?? "";
}

/** The open thread when this send should first ask to compact, else null. */
function guardedThread(composer, prompt) {
  const { props } = composer;
  // Compaction must be possible right now, and upstream must not already be compacting before this send.
  if (props.compactDisabled !== false) return null;
  if (props.resumeCompactionTokens != null && !props.keepFullHistory) return null;
  if (!guardsPrompt(prompt)) return null;
  const thread = readThread();
  if (!thread) return null;
  return overBudget(thread.used, thread.budget, snoozed.get(thread.threadKey) ?? null) ? thread : null;
}

/** The composer whose send this event starts, when the guard may look at it at all. */
function composerFor(target, inside) {
  if (!active || bypass || dialog || !(target instanceof Element)) return null;
  const composer = findComposer();
  return composer && inside(composer) ? composer : null;
}

/** Where upstream's window listener accepts an Enter as a composer send. */
function upstreamSendTarget(target, editor) {
  if (target === document.body || target === document.documentElement) return true;
  if (editor.contains(target)) return !target.closest("textarea, input, button");
  return !target.closest(INTERACTIVE) && !document.querySelector(OPEN_MODAL);
}

function onKeyDown(event) {
  if (event.key !== "Enter" || event.defaultPrevented) return;
  // While the dialog is open, an Enter that landed outside it (focus fell to the page) must not send.
  if (active && dialog && event.target instanceof Node && !dialog.contains(event.target)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  const composer = composerFor(event.target, ({ editor }) => upstreamSendTarget(event.target, editor));
  if (!composer || document.querySelector(COMPOSER_MENU_ITEM)) return;
  const prompt = promptText(composer.editor);
  const mod = event.ctrlKey || event.metaKey;
  // Plain Enter is a newline under the Ctrl/Cmd+Enter send settings; only read the setting then.
  if (!sendsOnEnter(event, prompt, mod ? "enter" : readSendShortcut(composer.editor) ?? "enter")) return;
  const thread = guardedThread(composer, prompt);
  if (!thread) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const { target } = event;
  const init = {
    key: event.key, code: event.code, keyCode: 13, ctrlKey: event.ctrlKey, metaKey: event.metaKey,
    bubbles: true, cancelable: true,
  };
  openDialog(thread, true, () => {
    if (!target.isConnected) return;
    // Upstream's Enter handler cancels the key it sends with; if nothing took the replay, submit the form.
    const taken = !target.dispatchEvent(new KeyboardEvent("keydown", init));
    const form = target.closest(FORM);
    if (!taken && form) form.requestSubmit();
  });
}

function onSubmit(event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.matches(FORM)) return;
  const composer = composerFor(form, ({ editor }) => editor.closest(FORM) === form);
  const thread = composer && guardedThread(composer, promptText(composer.editor));
  if (!thread) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const submitter = event.submitter?.isConnected ? event.submitter : null;
  openDialog(thread, false, () => form.isConnected && form.requestSubmit(submitter));
}

/**
 * Send buttons: the composer's own (a submit button whose click handler sends and cancels the native
 * submit) and the collapsed composer's round one. Matched by structure, so any UI language works.
 */
function sendButton(target) {
  const el = target instanceof Element ? target.closest("button") : null;
  if (!el || el.disabled || el.closest(".t3p-overlay")) return null;
  return (el.type === "submit" && el.closest(FORM)) || el.matches(TRANSITION_SEND) ? el : null;
}

function onClick(event) {
  if (event.button !== 0) return;
  const el = sendButton(event.target);
  if (!el) return;
  const composer = composerFor(el, ({ editor }) => {
    const form = editor.closest(FORM);
    return Boolean(form?.contains(el)) || el.matches(TRANSITION_SEND);
  });
  const thread = composer && guardedThread(composer, promptText(composer.editor));
  if (!thread) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  openDialog(thread, false, () => el.isConnected && !el.disabled && el.click());
}

/** Replays the send the guard held back, past the guard. */
function resend(replay) {
  bypass = true;
  try {
    replay();
  } finally {
    bypass = false;
  }
}

function button(label, onClick, primary = false) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "t3p-btn";
  if (primary) el.dataset.primary = "";
  el.textContent = label;
  el.addEventListener("click", onClick);
  return el;
}

const SOURCE_NOTES = {
  thread: "your budget for this chat",
  model: "your budget for this model",
  default: "your default budget",
  window: "¾ of this model's window",
  "auto-compact": "just under this provider's auto-compact point",
};

/** Number field plus "this chat" / "this model" / "every model" save buttons. */
function budgetEditor(thread, onSaved) {
  const wrap = document.createElement("div");
  wrap.className = "t3p-budget-edit";
  const input = document.createElement("input");
  input.type = "text";
  input.inputMode = "numeric";
  input.className = "t3p-budget-input";
  input.value = formatTokens(thread.budget);
  input.setAttribute("aria-label", "Token budget, e.g. 150k");
  const hasThread = thread.threadKey !== JSON.stringify([thread.props.environmentId ?? null, null]);
  const save = (scope) => {
    const tokens = clampBudget(input.value);
    if (tokens === null) {
      toast("Enter a token count such as 150k or 300000.");
      input.focus();
      return;
    }
    const budgets = readBudgets();
    if (scope === "thread") budgets.threads[thread.threadKey] = tokens;
    else if (scope === "model" && thread.model) budgets.models[thread.model] = tokens;
    else budgets.default = tokens;
    writeBudgets(budgets);
    toast(scope === "thread"
      ? `Budget for this chat: ${formatTokens(tokens)}`
      : scope === "model" && thread.model
        ? `Budget for ${thread.model}: ${formatTokens(tokens)}`
        : `Default budget: ${formatTokens(tokens)}`);
    onSaved?.();
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      save(hasThread ? "thread" : thread.model ? "model" : "default");
    }
  });
  wrap.append(input);
  if (hasThread) wrap.append(button("This chat", () => save("thread")));
  if (thread.model) wrap.append(button("This model", () => save("model")));
  wrap.append(button("All models", () => save("default")));
  if (hasThread && thread.budgets.threads[thread.threadKey] !== undefined) {
    wrap.append(button("Reset chat", () => {
      const budgets = readBudgets();
      delete budgets.threads[thread.threadKey];
      writeBudgets(budgets);
      toast("This chat follows the model or default budget again");
      onSaved?.();
    }));
  }
  if (thread.model && thread.budgets.models[thread.model] !== undefined) {
    wrap.append(button("Use default", () => {
      const budgets = readBudgets();
      delete budgets.models[thread.model];
      writeBudgets(budgets);
      toast(`${thread.model} uses the default budget again`);
      onSaved?.();
    }));
  }
  return wrap;
}

function closeDialog() {
  dialog?.remove();
  dialog = null;
}

/** Runs a dialog action only if the same chat is still open; otherwise drops it. */
function sameThread(thread, action) {
  return () => {
    const now = readThread();
    closeDialog();
    if (!now || now.threadKey !== thread.threadKey) {
      toast("You switched chats, so nothing was sent.");
      return;
    }
    action(now);
  };
}

function openDialog(thread, fromEnter, replay) {
  closeDialog();
  const openedAt = fromEnter ? Date.now() : 0;
  // The Enter that opened this must not also press "Compact first": wait for its keyup.
  let armed = !fromEnter;
  const overlay = document.createElement("div");
  overlay.className = "t3p-overlay t3p-budget-overlay";
  const card = document.createElement("div");
  card.className = "t3p-budget-card";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", "t3p-budget-title");
  const title = document.createElement("h2");
  title.id = "t3p-budget-title";
  title.textContent = `This chat holds ${formatTokens(thread.used)} tokens`;
  const body = document.createElement("p");
  const window_ = thread.max ? ` of a ${formatTokens(thread.max)} window` : "";
  body.textContent = `That's over ${formatTokens(thread.budget)} (${SOURCE_NOTES[thread.source]})${window_}. ` +
    "Compact first if the next task continues this work; start a new thread if it doesn't. " +
    "Your message stays in the box either way.";
  const model = document.createElement("p");
  model.className = "t3p-hint";
  model.textContent = thread.model ? `Model: ${thread.model}` : "";
  const actions = document.createElement("div");
  actions.className = "t3p-budget-actions";
  const compact = button("Compact first", sameThread(thread, (now) => startCompact(now, replay)), true);
  const send = button("Send anyway", sameThread(thread, (now) => {
    snoozed.set(now.threadKey, now.used);
    resend(replay);
  }));
  const cancel = button("Cancel", () => {
    closeDialog();
    thread.composer.editor.focus({ preventScroll: true });
  });
  const change = button("Change budget…", () => {
    change.replaceWith(budgetEditor(thread, () => {
      closeDialog();
      thread.composer.editor.focus({ preventScroll: true });
    }));
    card.querySelector(".t3p-budget-input")?.select();
  });
  change.classList.add("t3p-budget-change");
  actions.append(compact, send, cancel);
  card.append(title, body, model, actions, change);
  overlay.append(card);
  let pressedOutside = false;
  overlay.addEventListener("pointerdown", e => {
    pressedOutside = e.isPrimary && !e.button && e.target === overlay;
  });
  overlay.addEventListener("pointercancel", () => { pressedOutside = false; });
  overlay.addEventListener("click", e => {
    if (pressedOutside && !e.button && e.target === overlay) cancel.click();
    pressedOutside = false;
  });
  overlay.addEventListener("keyup", (event) => {
    if (event.key === "Enter") armed = true;
  });
  overlay.addEventListener("keydown", (event) => {
    trapTab(event, card);
    if (event.key === "Enter" && (event.repeat || !armed || Date.now() - openedAt < 350)) {
      event.preventDefault();
      event.stopPropagation();
      armed = false;
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancel.click();
    }
  });
  document.body.append(overlay);
  dialog = overlay;
  compact.focus();
}

const AUTO_SEND_DELAY_MS = 2500;

/** After a finished compaction, sends the held message on its own unless the chat or the text changed. */
function scheduleAutoSend(thread, size, prompt) {
  toast(`Compacted to ${size}. Sending in a moment… edit the message or switch chats to stop it.`, AUTO_SEND_DELAY_MS);
  thread.composer.editor.focus({ preventScroll: true });
  clearTimeout(autoSend);
  autoSend = setTimeout(() => {
    const now = readThread();
    if (!active || dialog || !now || now.threadKey !== thread.threadKey) return;
    if (promptText(now.composer.editor) !== prompt) {
      toast("Message changed, so it wasn't sent automatically.");
      return;
    }
    // The composer may have re-rendered during compaction, so the held replay's elements can be stale:
    // send through the composer that is on screen now.
    const form = now.composer.editor.closest(FORM);
    const submit = form?.querySelector("button[type='submit']:not(:disabled)");
    if (!form || !submit) {
      toast("Compacted. Press Enter to send.", 6000);
      return;
    }
    bypass = true;
    try {
      submit.click();
    } finally {
      bypass = false;
    }
  }, AUTO_SEND_DELAY_MS);
}

/** Runs upstream's /compact, then sends the held message once the thread is small enough. */
function startCompact(thread, replay) {
  const prompt = promptText(thread.composer.editor);
  const composer = findComposer();
  if (!composer || composer.props.compactDisabled !== false) {
    toast("Compaction isn't available right now.");
    return;
  }
  composer.props.onCompactContext();
  toast("Compacting… your message will send when it's done.", 5000);
  clearInterval(watcher);
  clearTimeout(autoSend);
  const started = Date.now();
  let idleSince = null;
  let sawBusy = false;
  watcher = setInterval(() => {
    const now = readThread();
    if (!now || now.threadKey !== thread.threadKey) {
      clearInterval(watcher);
      return;
    }
    const busy = now.props.compactDisabled !== false;
    if (busy) {
      sawBusy = true;
      idleSince = null;
    } else idleSince ??= Date.now();
    // Only a smaller context counts as compacted; the thread going idle again does not.
    if (!busy && now.used !== null && thread.used !== null && now.used < thread.used) {
      clearInterval(watcher);
      scheduleAutoSend(now, formatTokens(now.used), prompt);
      return;
    }
    const quietFor = idleSince === null ? 0 : Date.now() - idleSince;
    if ((sawBusy && quietFor > 30_000) || Date.now() - started > 15 * 60_000) {
      clearInterval(watcher);
      // The size may only refresh with the next turn; don't ask again until the chat really grows.
      snoozed.set(now.threadKey, now.used);
      toast("Compaction ended, but the new size hasn't shown yet. Press Enter to send; " +
        "this chat won't ask again until it grows 50k more.", 9000);
    }
  }, 1000);
}

// A line under Context in Thread Details: the budget for this chat, editable in place.
function contextSections() {
  return [...document.querySelectorAll("section")].filter(
    (section) => findPropsUp(section, (p) => p.headingId === CONTEXT_HEADING_ID, 3) !== null,
  );
}

function renderRow(row, thread) {
  if (row.querySelector(".t3p-budget-edit")) return;
  const label = row.querySelector(".t3p-hint");
  const amount = formatTokens(thread.budget);
  const text = thread.used === null ? "Usage unknown · Guard paused" : `Ask before sending above ${amount}`;
  if (label.textContent !== text) label.textContent = text;
  const title = [SOURCE_NOTES[thread.source], thread.model, thread.used !== null && `Now ${formatTokens(thread.used)} tokens`].filter(Boolean).join(" · ");
  if (label.title !== title) label.title = title;
}

function buildRow() {
  const row = document.createElement("div");
  row.className = "t3p-budget-row";
  row.dataset.t3pBudget = "";
  const label = document.createElement("span");
  label.className = "t3p-hint";
  const edit = button("Edit", () => {
    const thread = readThread();
    if (!thread) return;
    const close = () => {
      editor.remove();
      edit.hidden = false;
      renderRow(row, readThread() ?? thread);
      edit.focus({ preventScroll: true });
    };
    const editor = budgetEditor(thread, close);
    editor.append(button("Cancel", close));
    editor.addEventListener("keydown", event => {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    });
    edit.hidden = true;
    row.append(editor);
    editor.querySelector("input")?.select();
  });
  edit.title = "Edit token warning threshold";
  edit.ariaLabel = edit.title;
  row.append(label, edit);
  return row;
}

let lastRowSync = 0;

export const contextBudget = {
  id: "context-budget",
  title: "Context budget guard",
  surfaces: ["web", "desktop"],
  sync() {
    active = true;
    const sections = contextSections();
    if (!sections.length) {
      document.querySelectorAll(ROW).forEach((row) => row.remove());
      const composer = findComposer();
      if (!composer) return "idle";
      if (!warnedNoUsage && Date.now() - lastRowSync > 5000) {
        lastRowSync = Date.now();
        if (!findUsage(composer.editor)) {
          warnedNoUsage = true;
          console.warn("[t3p] context-budget: no context usage found next to the composer; the guard cannot check this chat.");
        }
      }
      return "ok";
    }
    // Reading usage walks the React tree; once a second is plenty for a label.
    if (Date.now() - lastRowSync < 1000 && sections.every((s) => s.querySelector(ROW))) return "ok";
    lastRowSync = Date.now();
    const thread = readThread();
    for (const section of sections) {
      let row = section.querySelector(ROW);
      if (!thread) {
        row?.remove();
        continue;
      }
      if (!row) {
        row = buildRow();
        section.append(row);
      }
      renderRow(row, thread);
    }
    return "ok";
  },
  stop() {
    active = false;
    clearInterval(watcher);
    clearTimeout(autoSend);
    closeDialog();
    document.querySelectorAll(ROW).forEach((row) => row.remove());
  },
};

// T3 sends on Enter from its own window capture listener, which stops the event for every later
// listener. Ours must be registered first, so it is added when the bundle loads (before T3 mounts on
// desktop) and is never removed; `active` turns it on and off.
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("submit", onSubmit, true);
  window.addEventListener("click", onClick, true);
}
