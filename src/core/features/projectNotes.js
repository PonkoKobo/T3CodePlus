import { addToComposer, findComposer } from "../composer.js";
import { annotateIcon, svgIcon } from "../icons.js";
import { checkoutLabel } from "../projectBoardData.js";
import { loadBoardProjects } from "../projectBoardProjects.js";
import { legacyEntryId, localDateKey, personalNotesKey, projectJournalKey, readJournal, updateJournal } from "../projectNotesData.js";
import { renderNotesMarkdown } from "../projectNotesMarkdown.js";
import { createProjectNotesSync } from "../projectNotesSync.js";
import { notesJournal, notesSummary } from "../projectNotesSyncData.js";
import { findPropsUp } from "../react.js";

const VIEWS = [
  ["summary", "Project notes"], ["journal", "Journal"], ["important", "Important"],
  ["personal", "Personal"], ["pinned", "Pinned"],
];
const notesIcon = ["M5 3h14v18H5z", "M8 8h8", "M8 12h8", "M8 16h5"];
const backIcon = ["M19 12H5", "m12 19-7-7 7-7"];
const starIcon = ["m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"];
const defaultViewEvent = "t3p-notes-default-view";
const shortcut = "Ctrl+`";
const toggleKeys = "Control+`";
const personalStatus = "Personal notes stay in this T3 Code profile";
const formatDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const saveError = "Couldn’t save this entry. Copy your text before closing T3 Code.";
const drafts = new Map();
const overviewDrafts = new Map();
const heightKey = "t3p.notes-height";
const heightListeners = new Set();
let preferredHeight;
let drawer;
let registry;
let loading;

export function findProjectComposer() {
  const form = document.querySelector("[data-chat-composer-form]");
  const props = form && findPropsUp(form, (value) => typeof value.onCompactContext === "function" &&
    "activeProjectId" in value && "routeThreadRef" in value);
  return props && { form, props };
}

function node(tag, className, ...children) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...children);
  return el;
}

function button(label, action, className = "t3p-btn") {
  const el = node("button", className, label);
  el.type = "button";
  el.addEventListener("click", action);
  return el;
}

function markdownPreview() {
  const preview = node("div", "t3p-notes-preview");
  preview.tabIndex = 0;
  preview.setAttribute("role", "region");
  return preview;
}

function entryLabel(id) {
  if (id === legacyEntryId) return "Previous project note";
  const date = new Date(id + "T12:00:00");
  return id === localDateKey() ? "Today" : formatDate.format(date);
}

function resizeNotes(root, surface, handle, inDialog) {
  let drag;
  function limits() {
    const max = Math.round(parseFloat(getComputedStyle(surface).maxHeight));
    return { min: Math.min(240, max), max };
  }
  function syncHeight() {
    if (preferredHeight === undefined) {
      try { preferredHeight = parseHeight(localStorage.getItem(heightKey)); } catch {}
    }
    if (preferredHeight) surface.style.setProperty("--t3p-notes-height", `${preferredHeight}px`);
    else surface.style.removeProperty("--t3p-notes-height");
    updateRange();
  }
  function parseHeight(value) {
    const height = Number(value);
    return height > 0 && Number.isFinite(height) ? height : null;
  }
  function updateRange() {
    if (handle.hidden || !root.isConnected) return;
    const { min, max } = limits();
    handle.setAttribute("aria-valuemin", min);
    handle.setAttribute("aria-valuemax", max);
    handle.setAttribute("aria-valuenow", surface.offsetHeight);
    handle.setAttribute("aria-valuetext", `${surface.offsetHeight} pixels`);
  }
  function setHeight(height) {
    const { min, max } = limits();
    surface.style.setProperty("--t3p-notes-height", `${Math.round(Math.max(min, Math.min(height, max)))}px`);
    updateRange();
  }
  function saveHeight() {
    preferredHeight = surface.offsetHeight;
    try { localStorage.setItem(heightKey, String(preferredHeight)); } catch {}
    heightListeners.forEach((listener) => listener());
  }

  handle.addEventListener("pointerdown", (event) => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    handle.focus({ preventScroll: true });
    const height = surface.offsetHeight;
    drag = { id: event.pointerId, y: event.clientY, height, scale: surface.getBoundingClientRect().height / height };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const delta = (event.clientY - drag.y) / drag.scale;
    setHeight(drag.height + (inDialog ? delta : -delta));
  });
  handle.addEventListener("lostpointercapture", (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!handle.hidden && surface.offsetHeight !== drag.height) saveHeight();
    drag = null;
    syncHeight();
  });
  handle.addEventListener("keydown", (event) => {
    const { min, max } = limits();
    const step = inDialog ? -24 : 24;
    const height = surface.offsetHeight;
    const sizes = { ArrowUp: height + step, ArrowDown: height - step, Home: min, End: max };
    if (!Object.hasOwn(sizes, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    setHeight(sizes[event.key]);
    if (surface.offsetHeight !== height) saveHeight();
    else syncHeight();
  });
  function syncUnlessDragging() {
    if (!drag) syncHeight();
  }
  function onStorage(event) {
    if (event.key !== heightKey && event.key !== null) return;
    preferredHeight = parseHeight(event.newValue);
    syncUnlessDragging();
  }
  window.addEventListener("resize", updateRange);
  window.addEventListener("storage", onStorage);
  heightListeners.add(syncUnlessDragging);
  return {
    sync: syncHeight,
    updateRange,
    dispose() {
      window.removeEventListener("resize", updateRange);
      window.removeEventListener("storage", onStorage);
      heightListeners.delete(syncUnlessDragging);
    },
  };
}

function createDrawer(host, project, composer, addTask, { inDialog = false, inThread = false } = {}) {
  const panelId = inDialog ? "t3p-journal-dialog-panel" : "t3p-notes-panel";
  const projectKey = project && projectJournalKey(project);
  const defaultViewKey = projectKey && projectKey + ".default-view";
  const composerStack = composer && (composer.form.closest("[data-chat-composer-stack]") ?? composer.form);
  let view = project ? "summary" : "personal";
  let activeId;
  let noteKey;
  let editing;
  let entries = [];
  let preferredView;
  let menuView;
  let menuTab;
  let observedFields = {};
  let syncPoll;
  let saving = false;
  let refreshOnBlur = false;
  const root = node("section", "t3p-notes");
  root.classList.toggle("t3p-notes-docked", !inDialog && !inThread);
  root.classList.toggle("t3p-notes-thread", inThread);
  root.setAttribute("aria-label", "Notes");
  const title = node("span", "t3p-notes-title", "Notes");
  const scope = node("span", "t3p-notes-scope");
  const identity = inThread
    ? button("", () => setOpen(false, true), "t3p-notes-identity t3p-notes-back")
    : node("div", "t3p-notes-identity");
  identity.append(svgIcon(inThread ? backIcon : notesIcon), title, scope);
  if (inThread) {
    identity.setAttribute("aria-label", "Collapse Notes");
    identity.setAttribute("aria-controls", panelId);
    identity.title = "Collapse Notes (Esc)";
  }
  const arrow = svgIcon(["m6 15 6-6 6 6"]);
  const toggleOpen = () => setOpen(panel.hidden, true);
  const toggle = button("", toggleOpen, "t3p-notes-toggle");
  toggle.append(node("kbd", "t3p-notes-shortcut", shortcut), arrow);
  toggle.setAttribute("aria-controls", panelId);
  const launcher = inThread ? button("", toggleOpen, "t3p-notes-launcher") : null;
  if (launcher) {
    launcher.append(svgIcon(notesIcon), svgIcon(backIcon));
    launcher.setAttribute("aria-controls", panelId);
  }
  const tabs = node("div", "t3p-notes-tabs");
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", "Notes view");
  const list = node("div", "t3p-notes-entries");
  list.setAttribute("aria-label", "Entries");
  const heading = node("label", "t3p-notes-entry-title");
  heading.htmlFor = panelId + "-entry";
  const date = node("span", "t3p-notes-date");
  const editor = node("textarea", "t3p-board-input t3p-notes-editor");
  editor.id = heading.htmlFor;
  const entryPreview = markdownPreview();
  const pin = button("Pin", () => {
    const pinned = entries.find(({ id }) => id === activeId)?.pinned ?? false;
    if (!save({ pinned: !pinned })) return;
    if (pinned && view === "important") {
      view = "journal";
      render();
      pin.focus();
    } else {
      renderEntries();
    }
  });
  // Keep keyboard and pointer actions on the same note. A pointer press can move
  // focus and clear a preview selection before the browser dispatches click.
  function activeField() {
    return view === "summary" ? overview : editor;
  }
  function selectedText() {
    const field = activeField();
    if (editing) return field.value.slice(field.selectionStart, field.selectionEnd).trim();
    const preview = view === "summary" ? summaryPreview : entryPreview;
    const selection = window.getSelection();
    return selection?.rangeCount && preview.contains(selection.anchorNode) && preview.contains(selection.focusNode)
      ? selection.toString().trim() : "";
  }
  let pressed;
  function actionText(event) {
    const selection = event.detail && pressed?.key === noteKey && pressed.button === event.currentTarget
      ? pressed.selection : selectedText();
    pressed = null;
    if (!project || view === "personal" || view === "pinned") return "";
    return selection || activeField().value.trim();
  }
  let inserting = false;
  const insert = button("Insert into draft", async event => {
    const value = actionText(event);
    const current = findComposer();
    if (!value || !current || inserting || !composer?.form.contains(current.editor)) return;
    const key = noteKey;
    inserting = insert.disabled = true;
    const isCurrent = () => root.isConnected && noteKey === key && composer.form.contains(current.editor);
    try {
      const result = await addToComposer(current.editor, { text: value, isCurrent });
      if (isCurrent()) status.textContent = result.text ? "Added to draft" : "Couldn’t add this note to the draft.";
    } catch {
      if (isCurrent()) status.textContent = "Couldn’t add this note to the draft.";
    } finally {
      inserting = false;
      updateNoteActions();
    }
  });
  const task = button("Add to Kanban", event => {
    const value = actionText(event);
    if (value) addTask(project, task, value);
  });
  for (const control of [insert, task]) {
    control.addEventListener("pointerdown", () => {
      pressed = { key: noteKey, button: control, selection: selectedText() };
    });
  }
  function updateNoteActions() {
    const hasText = Boolean(activeField().value.trim());
    insert.disabled = !hasText || !composer || inserting;
    task.disabled = !hasText;
  }
  const status = node("p", "t3p-notes-status");
  status.setAttribute("role", "status");
  const edit = button("Edit", () => {
    editing = !editing;
    if (!editing && refreshOnBlur) render();
    renderNote(true);
  });
  function actionLabel(control, label) {
    control.querySelector("span").textContent = label;
    control.ariaLabel = label;
  }
  for (const [control, icon] of [
    [edit, annotateIcon()],
    [pin, svgIcon(["m16 3 5 5-4 1-3 5v2l-2 2-3-3-5 5-1-1 5-5-3-3 2-2h2l5-3z"])],
    [insert, svgIcon(["M4 5v14h16v-4", "M9 12h11m-4-4 4 4-4 4"])],
    [task, svgIcon(["M4 4h16v16H4z", "M9 4v10M15 4v7"])],
  ]) {
    const label = control.textContent;
    control.replaceChildren(icon, node("span", "", label));
    control.ariaLabel = label;
  }
  insert.title = "Add the selection or the whole note to your draft without sending";
  task.title = "Create a task from the selection or the whole note";
  task.classList.add("t3p-notes-task");
  const actions = node("div", "t3p-notes-actions", edit, pin, insert, task);
  const sharedStatus = node("span", "t3p-notes-status");
  sharedStatus.setAttribute("role", "status");
  const syncButton = button("Enable sync", () => {
    try {
      const state = sync.read();
      if (!state && !window.confirm(
        "Sync Project Notes and Journal through this project’s folder? Clients with access to the folder can read the synced notes.",
      )) return;
      sync.setEnabled(!state?.enabled);
      render();
    } catch {
      status.textContent = "Couldn’t change the Notes sync setting.";
    }
  });
  tabs.title = "Tab to a view · Enter to select · Esc to close";
  syncButton.classList.add("t3p-notes-sync");
  syncButton.title = "Sync project notes and journal entries through the project folder";
  const footer = node("div", "t3p-notes-footer",
    node("div", "t3p-notes-feedback", status, sharedStatus, syncButton), actions);
  const detail = node("div", "t3p-notes-detail",
    node("div", "t3p-notes-entry-heading", heading, date), editor, entryPreview);
  const empty = node("p", "t3p-notes-empty", "Pin a journal entry to see it here.");
  const body = node("div", "t3p-notes-body", list, detail, empty);
  const overviewKey = projectKey && projectKey + ".notes";
  const overview = node("textarea", "t3p-board-input t3p-notes-editor");
  overview.setAttribute("aria-label", "Project notes for " + (project?.title ?? ""));
  overview.placeholder = "Write notes for this project…";
  overview.addEventListener("input", () => {
    updateNoteActions();
    try {
      if (sync?.read()) {
        saveShared({ summary: overview.value });
        status.textContent = "";
      } else {
        localStorage.setItem(overviewKey, overview.value);
        status.textContent = "Saved locally";
      }
      overviewDrafts.delete(overviewKey);
    } catch {
      overviewDrafts.set(overviewKey, overview.value);
      status.textContent = saveError;
    }
  });
  const summaryPreview = markdownPreview();
  summaryPreview.setAttribute("aria-label", overview.getAttribute("aria-label"));
  const summary = node("div", "t3p-notes-summary", overview, summaryPreview);
  const pinnedEntries = node("div", "t3p-notes-pinned");
  const panel = node("div", "t3p-notes-panel", summary, body, pinnedEntries, footer);
  const sync = project?.workspaceRoot ? createProjectNotesSync(project, sharedChanged) : null;
  panel.id = panelId;
  const handle = node("div", "t3p-notes-resize");
  handle.tabIndex = 0;
  handle.setAttribute("role", "separator");
  handle.setAttribute("aria-orientation", "horizontal");
  handle.setAttribute("aria-label", "Notes height");
  handle.setAttribute("aria-controls", panelId);
  handle.title = "Drag or use ↑ and ↓ to resize Notes";
  const surface = node("div", "t3p-notes-surface");
  root.append(surface);
  if (launcher) root.append(launcher);
  const header = node("header", "t3p-notes-header", identity, tabs, toggle);
  surface.append(...(inDialog ? [header, panel, handle] : [handle, header, panel]));
  const resize = resizeNotes(root, surface, handle, inDialog);

  const storageKey = () => view === "personal" ? personalNotesKey : projectKey;
  const draftKey = (id) => JSON.stringify([storageKey(), id]);
  const defaultAction = button("", () => {
    const next = preferredView === menuView ? null : menuView;
    try {
      if (next) localStorage.setItem(defaultViewKey, next);
      else localStorage.removeItem(defaultViewKey);
      window.dispatchEvent(new CustomEvent(defaultViewEvent, { detail: defaultViewKey }));
    } catch {
      status.textContent = "Couldn’t save the default Notes tab.";
    }
    closeTabMenu(true);
  });
  defaultAction.setAttribute("role", "menuitem");
  const tabMenu = node("div", "t3p-notes-tab-menu", defaultAction);
  tabMenu.id = panelId + "-tab-menu";
  tabMenu.hidden = true;
  tabMenu.setAttribute("role", "menu");
  tabMenu.setAttribute("aria-label", "Notes tab options");
  const tabButtons = VIEWS.map(([id, label]) => {
    const tab = button(label, () => {
      if (view === id) return;
      showView(id);
    });
    tab.disabled = !project && id !== "personal";
    if (tab.disabled) tab.title = "Choose a T3 Code project to use its journal.";
    const star = svgIcon(starIcon);
    star.classList.add("t3p-notes-default-star");
    star.setAttribute("hidden", "");
    tab.append(star);
    const tabSlot = node("div", "t3p-notes-tab-slot", tab);
    tabs.append(tabSlot);
    if (project) {
      tab.setAttribute("aria-haspopup", "menu");
      tab.setAttribute("aria-expanded", "false");
      function openMenu(event) {
        event.preventDefault();
        closeTabMenu();
        menuView = id;
        menuTab = tab;
        defaultAction.textContent = preferredView === id ? "Reset default tab" : "Set as default tab";
        tab.after(tabMenu);
        tabMenu.hidden = false;
        tabMenu.style.translate = "";
        const bounds = tabMenu.getBoundingClientRect();
        const scale = bounds.width / tabMenu.offsetWidth;
        const x = Math.max(8 - bounds.left, Math.min(0, window.innerWidth - 8 - bounds.right));
        const y = Math.min(0, window.innerHeight - 8 - bounds.bottom);
        if (x || y) tabMenu.style.translate = `${x / scale}px ${y / scale}px`;
        tab.setAttribute("aria-expanded", "true");
        tab.setAttribute("aria-controls", tabMenu.id);
        defaultAction.focus({ preventScroll: true });
      }
      tab.addEventListener("contextmenu", openMenu);
      tab.addEventListener("keydown", (event) => {
        if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) openMenu(event);
      });
    }
    return tab;
  });

  function closeTabMenu(moveFocus = false) {
    if (!menuTab) return;
    const tab = menuTab;
    menuTab = menuView = undefined;
    tabMenu.hidden = true;
    tab.setAttribute("aria-expanded", "false");
    tab.removeAttribute("aria-controls");
    if (moveFocus) tab.focus({ preventScroll: true });
  }

  function dismissTabMenu(event) {
    if (menuTab && !tabMenu.contains(event.target)) closeTabMenu();
  }

  tabMenu.addEventListener("focusout", (event) => {
    if (!tabMenu.contains(event.relatedTarget)) closeTabMenu();
  });
  tabMenu.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    closeTabMenu(true);
  });

  function syncDefaultView() {
    if (!project) return;
    let stored;
    try { stored = localStorage.getItem(defaultViewKey); } catch {}
    preferredView = VIEWS.some(([id]) => id === stored) ? stored : undefined;
    tabButtons.forEach((tab, i) => {
      const [id, label] = VIEWS[i];
      const isDefault = id === (preferredView ?? "summary");
      tab.lastElementChild.toggleAttribute("hidden", !isDefault);
      tab.ariaLabel = isDefault ? `${label}, default tab` : label;
      tab.title = isDefault ? "Default Notes tab · Right-click for options" : "Right-click for tab options";
    });
  }

  function defaultViewChanged(event) {
    if (event.detail === defaultViewKey) syncDefaultView();
  }

  function setOpen(open, moveFocus = false) {
    closeTabMenu();
    handle.hidden = tabs.hidden = panel.hidden = !open;
    const label = open ? "Collapse Notes" : "Open Notes";
    const hint = open ? `Collapse Notes (${shortcut} or Esc)` : `Open Notes (${shortcut})`;
    for (const control of launcher ? [toggle, launcher] : [toggle]) {
      control.setAttribute("aria-expanded", String(open));
      control.setAttribute("aria-keyshortcuts", open ? toggleKeys + " Escape" : toggleKeys);
      control.ariaLabel = label;
      control.title = hint;
    }
    if (launcher) surface.hidden = !open;
    root.classList.toggle("t3p-notes-open", open);
    clearInterval(syncPoll);
    if (open) {
      syncDefaultView();
      showView(project ? (preferredView ?? (inDialog ? "journal" : "summary")) : "personal");
      resize.sync();
      refreshShared();
      if (sync) syncPoll = setInterval(refreshShared, 15_000);
    }
    if (moveFocus) {
      const target = open ? tabButtons[VIEWS.findIndex(([id]) => id === view)] : launcher ?? toggle;
      target.focus({ preventScroll: true });
    }
  }

  function showView(id, entryId) {
    view = id;
    pressed = null;
    activeId = entryId;
    noteKey = undefined;
    panel.scrollTop = 0;
    render();
  }

  function showEntry(id) {
    showView("journal", id);
    (editing ? editor : entryPreview).focus({ preventScroll: true });
  }

  function renderNote(moveFocus = false) {
    const isSummary = view === "summary";
    const field = isSummary ? overview : editor;
    const preview = isSummary ? summaryPreview : entryPreview;
    const key = isSummary ? overviewKey : draftKey(activeId);
    if (noteKey !== key) {
      noteKey = key;
      editing = !field.value.trim();
    }
    field.hidden = !editing;
    preview.hidden = editing;
    if (!editing) {
      if (!field.value.trim()) {
        preview.replaceChildren(node("p", "t3p-notes-empty", "No notes yet."));
      } else {
        try {
          preview.innerHTML = renderNotesMarkdown(field.value);
        } catch {
          preview.replaceChildren(node("p", "t3p-notes-plain", field.value));
        }
      }
      preview.scrollTop = 0;
    }
    actionLabel(edit, editing ? "Done" : "Edit");
    edit.title = editing ? "Preview Markdown" : "Edit Markdown";
    edit.replaceChild(editing ? svgIcon(["m5 12 5 5L20 7"]) : annotateIcon(), edit.firstChild);
    updateNoteActions();
    if (moveFocus) (editing ? field : preview).focus({ preventScroll: true });
  }

  function renderSummary() {
    try {
      const shared = sync?.read();
      observedFields = shared?.fields ?? {};
      const saved = shared ? notesSummary(observedFields) : localStorage.getItem(overviewKey);
      overview.value = overviewDrafts.get(overviewKey) ?? saved ?? "";
      if (overviewDrafts.has(overviewKey)) status.textContent = saveError;
    } catch {
      overview.value = overviewDrafts.get(overviewKey) ?? "";
      status.textContent = "Couldn’t read the saved project notes.";
    }
  }

  function renderPinned() {
    const snippet = document.createElement("template");
    const pinned = visibleIds().map((id) => {
      const entry = entries.find((entry) => entry.id === id);
      const link = button("", () => showEntry(id), "t3p-notes-pinned-entry");
      const text = (drafts.get(draftKey(id)) ?? entry.text).trim();
      let excerpt = text;
      try {
        snippet.innerHTML = renderNotesMarkdown(text);
        snippet.content.querySelectorAll("br").forEach((lineBreak) => lineBreak.replaceWith("\n"));
        excerpt = snippet.content.textContent.trim() || text;
      } catch {}
      link.append(node("strong", "", entryLabel(id)), node("span", "", excerpt));
      return link;
    });
    pinnedEntries.replaceChildren(...(pinned.length ? pinned :
      [node("p", "t3p-notes-empty", "Pin a journal entry to see it here.")]));
  }

  function save(change) {
    try {
      const shared = view !== "personal" && sync?.read();
      if (shared) {
        const changes = Object.fromEntries(Object.entries(change).map(([property, value]) => [activeId + "." + property, value]));
        if ("text" in change && !change.text.trim() && activeId !== legacyEntryId) changes[activeId + ".pinned"] = false;
        entries = notesJournal(saveShared(changes));
      } else {
        entries = updateJournal(localStorage, storageKey(), project, activeId, change);
      }
      if ("text" in change) drafts.delete(draftKey(activeId));
      status.textContent = view === "personal" ? personalStatus : shared ? "" : "Saved locally";
      return true;
    } catch {
      if ("text" in change) drafts.set(draftKey(activeId), change.text);
      status.textContent = saveError;
      return false;
    }
  }

  function visibleIds() {
    const onlyPinned = view === "important" || view === "pinned";
    const saved = entries.filter(({ id, text, pinned }) =>
      (text.trim() || drafts.has(draftKey(id))) && (!onlyPinned || pinned)).map(({ id }) => id);
    if (!onlyPinned) {
      saved.push(localDateKey());
      for (const key of drafts.keys()) {
        const [scopeKey, id] = JSON.parse(key);
        if (scopeKey === storageKey()) saved.push(id);
      }
    }
    return [...new Set(saved)].sort((a, b) => a === legacyEntryId ? 1 : b === legacyEntryId ? -1 : b.localeCompare(a));
  }

  function renderEntries() {
    const ids = visibleIds();
    list.hidden = ids.length < 2;
    body.classList.toggle("t3p-notes-single-entry", list.hidden);
    const entry = entries.find(({ id }) => id === activeId);
    const hasText = Boolean(editor.value.trim());
    list.replaceChildren(...ids.map((id) => {
      const item = button(entryLabel(id), () => {
        showView(view, id);
        list.querySelector('[aria-current="true"]')?.focus();
      }, "t3p-notes-entry");
      item.setAttribute("aria-current", String(id === activeId));
      if (view === "journal" && entries.some((entry) => entry.id === id && entry.pinned)) {
        item.append(svgIcon(["m16 3 5 5-4 1-3 5v2l-2 2-3-3-5 5-1-1 5-5-3-3 2-2h2l5-3z"]));
        item.ariaLabel = `${entryLabel(id)} · Pinned`;
      }
      return item;
    }));
    actionLabel(pin, entry?.pinned ? "Unpin" : "Pin");
    pin.title = entry?.pinned ? "Unpin entry" : "Pin entry";
    pin.setAttribute("aria-pressed", String(entry?.pinned ?? false));
    pin.disabled = !hasText || drafts.has(draftKey(activeId));
    updateNoteActions();
  }

  function render() {
    refreshOnBlur = false;
    tabButtons.forEach((tab, i) => tab.setAttribute("aria-pressed", String(VIEWS[i][0] === view)));
    status.textContent = view === "personal" ? personalStatus : "";
    renderSharedStatus();
    actions.hidden = edit.hidden = pin.hidden = insert.hidden = task.hidden = true;
    summary.hidden = body.hidden = pinnedEntries.hidden = true;
    if (view === "summary") {
      summary.hidden = false;
      renderSummary();
      actions.hidden = edit.hidden = task.hidden = false;
      insert.hidden = !composer;
      renderNote();
      return;
    }
    try {
      const shared = view !== "personal" && sync?.read();
      observedFields = shared ? shared.fields : {};
      entries = shared ? notesJournal(observedFields) : readJournal(localStorage, storageKey(), project);
    } catch {
      entries = [];
      status.textContent = "Couldn’t open the saved entries in this profile.";
      return;
    }
    if (view === "pinned") {
      pinnedEntries.hidden = false;
      renderPinned();
      return;
    }
    body.hidden = false;
    const ids = visibleIds();
    if (!ids.includes(activeId)) activeId = ids[0];
    list.hidden = detail.hidden = !activeId;
    empty.hidden = Boolean(activeId);
    if (!activeId) return;
    heading.textContent = entryLabel(activeId);
    entryPreview.setAttribute("aria-label", heading.textContent);
    date.textContent = activeId === localDateKey() ? formatDate.format(new Date()) :
      activeId === legacyEntryId ? project.workspaceRoot : "";
    date.title = date.textContent;
    editor.value = drafts.get(draftKey(activeId)) ?? entries.find(({ id }) => id === activeId)?.text ?? "";
    if (drafts.has(draftKey(activeId))) status.textContent = saveError;
    editor.placeholder = view === "personal" ? "What’s on your mind?" : "What changed? Where did you leave off?";
    actions.hidden = edit.hidden = false;
    pin.hidden = task.hidden = view === "personal";
    insert.hidden = !composer || view === "personal";
    renderNote();
    renderEntries();
  }

  function storageChanged(event) {
    if (event.key === defaultViewKey || event.key === null) syncDefaultView();
    if (!panel.hidden && (event.key === storageKey() || event.key === overviewKey || event.key === null) &&
        document.activeElement !== editor && document.activeElement !== overview) render();
  }

  function renderSharedStatus() {
    syncButton.hidden = !sync || view === "personal";
    if (syncButton.hidden) {
      sharedStatus.textContent = "";
      return;
    }
    try {
      const state = sync.read();
      syncButton.textContent = state?.enabled ? "Pause sync" : state ? "Resume sync" : "Enable sync";
      sharedStatus.textContent = sync.label(state);
    } catch {
      sharedStatus.textContent = "Couldn’t read Notes sync data.";
    }
  }

  function sharedChanged(dataChanged) {
    if (panel.hidden || view === "personal") return;
    if (dataChanged && !saving) {
      if (document.activeElement !== editor && document.activeElement !== overview) return render();
      refreshOnBlur = true;
    }
    renderSharedStatus();
  }

  function saveShared(changes) {
    saving = true;
    try {
      const { fields, observed } = sync.save(observedFields, changes);
      observedFields = observed;
      return fields;
    } finally {
      saving = false;
    }
  }

  function refreshShared() {
    if (!panel.hidden && !document.hidden) sync?.refresh();
  }

  editor.addEventListener("input", () => {
    save({ text: editor.value });
    renderEntries();
  });
  editor.addEventListener("blur", () => {
    if (!panel.hidden && view === "important" && !editor.value.trim()) render();
  });
  for (const field of [editor, overview]) {
    field.addEventListener("blur", () => {
      if (!refreshOnBlur) return;
      setTimeout(() => {
        if (refreshOnBlur && root.isConnected && !panel.hidden &&
            document.activeElement !== editor && document.activeElement !== overview) render();
      }, 0);
    });
  }
  panel.addEventListener("click", async (event) => {
    const file = event.target.closest(".t3p-notes-preview [data-t3p-note-file]");
    if (!file) return;
    try {
      await navigator.clipboard.writeText(file.dataset.t3pNoteFile);
      status.textContent = "File link copied";
    } catch {
      status.textContent = "Couldn’t copy the file link.";
    }
  });
  root.addEventListener("keydown", (event) => {
    if (inDialog || panel.hidden || event.key !== "Escape" || event.defaultPrevented || event.isComposing ||
        event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false, true);
  });
  function toggleShortcut(event) {
    if (event.code !== "Backquote" || !event.ctrlKey || event.altKey || event.shiftKey ||
        event.metaKey || event.isComposing ||
        event.getModifierState("AltGraph") || event.defaultPrevented ||
        document.querySelector('.t3p-menu, dialog[open], [role="dialog"][aria-modal="true"]') ||
        event.target?.closest?.('.xterm, [data-terminal], [data-keybinding-capture]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    setOpen(panel.hidden, true);
  }
  scope.textContent = project?.title ?? "";
  if (!inDialog) window.addEventListener("keydown", toggleShortcut, true);
  window.addEventListener("storage", storageChanged);
  window.addEventListener("online", refreshShared);
  window.addEventListener("focus", refreshShared);
  if (project) {
    window.addEventListener(defaultViewEvent, defaultViewChanged);
    document.addEventListener("pointerdown", dismissTabMenu, true);
  }
  setOpen(inDialog);
  if (inDialog) {
    toggle.hidden = true;
  }
  host.append(root);
  if (inDialog) resize.sync();

  function setLayoutLength(name, length) {
    const value = `${length}px`;
    if (root.style.getPropertyValue(name) !== value) root.style.setProperty(name, value);
  }

  function align() {
    if (!composerStack?.isConnected) return;
    const formBounds = composer.form.getBoundingClientRect();
    const stackBounds = composerStack.getBoundingClientRect();
    const hostBounds = host.getBoundingClientRect();
    if (!formBounds.width || !hostBounds.width || !host.offsetWidth) return;
    const scale = hostBounds.width / host.offsetWidth;
    if (inThread) {
      // Stack the panel above the launcher when the composer has no room alongside it.
      const bottom = Math.max(8, (hostBounds.bottom - stackBounds.top) / scale + 8);
      const gutter = (stackBounds.left - hostBounds.left) / scale;
      setLayoutLength("--t3p-notes-thread-bottom", bottom);
      root.classList.toggle("t3p-notes-launcher-stacked", gutter < 52);
      setLayoutLength("--t3p-notes-available-height", hostBounds.height / scale - bottom - 8);
    } else {
      setLayoutLength("--t3p-notes-left", (formBounds.left - hostBounds.left) / scale);
      setLayoutLength("--t3p-notes-width", formBounds.width / scale);
      root.classList.add("t3p-notes-aligned");
      root.classList.toggle("t3p-notes-narrow", formBounds.width / scale <= 590);
      setLayoutLength("--t3p-notes-available-height",
        (root.getBoundingClientRect().bottom - stackBounds.bottom) / scale - 8);
    }
    resize.updateRange();
  }
  const observer = composer ? new ResizeObserver(align) : null;
  observer?.observe(host);
  if (composer) {
    if (!inThread) observer.observe(root);
    observer.observe(composer.form);
    if (composerStack !== composer.form) observer.observe(composerStack);
  }
  align();
  return {
    open: () => {
      if (panel.hidden) setOpen(true, true);
      else tabButtons[VIEWS.findIndex(([id]) => id === view)]?.focus({ preventScroll: true });
    },
    root, host, projectKey, form: composer?.form, threadId: composer?.props.activeThreadId, inThread, align,
    dispose() {
      clearInterval(syncPoll);
      sync?.dispose();
      observer?.disconnect();
      resize.dispose();
      window.removeEventListener("keydown", toggleShortcut, true);
      window.removeEventListener("storage", storageChanged);
      window.removeEventListener("online", refreshShared);
      window.removeEventListener("focus", refreshShared);
      window.removeEventListener(defaultViewEvent, defaultViewChanged);
      document.removeEventListener("pointerdown", dismissTabMenu, true);
      root.remove();
    },
  };
}

let closeJournalDialog;

export async function openJournalDialog(trigger, addTask) {
  const composer = findProjectComposer();
  const projects = (await loadBoardProjects()).getProjects();
  closeJournalDialog?.();
  const dialog = node("dialog", "t3p-project-board");
  dialog.setAttribute("aria-label", "Journal");
  const picker = node("select", "t3p-board-input");
  picker.setAttribute("aria-label", "Journal project");
  for (const project of projects) {
    const option = node("option", "", checkoutLabel(project, projects));
    option.title = project.workspaceRoot;
    picker.append(option);
  }
  const active = projects.findIndex((p) => p.id === composer?.props.activeProjectId &&
    p.environmentId === composer?.props.environmentId);
  if (projects.length) picker.selectedIndex = Math.max(0, active);
  picker.hidden = !projects.length;
  const host = node("div", "");
  let journal;
  function selectProject() {
    journal?.dispose();
    const project = projects[picker.selectedIndex];
    picker.title = project?.workspaceRoot ?? "";
    journal = createDrawer(host, project, undefined, addTask, { inDialog: true });
  }
  picker.addEventListener("change", selectProject);
  dialog.append(node("header", "t3p-board-header", node("h2", "t3p-board-heading", "Journal"),
    picker, button("Close", () => dialog.close())), host);
  closeJournalDialog = () => {
    journal?.dispose();
    dialog.remove();
    closeJournalDialog = null;
    if (trigger.isConnected) trigger.focus();
  };
  dialog.addEventListener("close", closeJournalDialog, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  selectProject();
}

export function syncProjectNotes(schedule, addTask) {
  const composer = findProjectComposer();
  const host = composer?.form.closest("[data-chat-column]") ??
    document.querySelector('[data-slot="sidebar-inset"][data-workspace-area="home"] [data-slot="empty"]')?.parentElement;
  if (!host || host.closest("[inert]")) {
    drawer?.dispose();
    drawer = null;
    return;
  }
  if (composer?.props.activeProjectId && !registry && !loading) {
    const pending = loadBoardProjects();
    loading = pending;
    pending.then((value) => {
      if (loading !== pending) return;
      registry = value;
      schedule();
    }).catch(() => {}).finally(() => {
      if (loading === pending) loading = null;
    });
  }
  const { activeProjectId, environmentId, activeThreadId, draftId } = composer?.props ?? {};
  const inThread = Boolean(activeThreadId && !draftId);
  const project = activeProjectId && registry?.getProjects().find(({ id, environmentId: env }) =>
    id === activeProjectId && env === environmentId);
  const projectKey = project ? projectJournalKey(project) : undefined;
  if (drawer?.root.isConnected && drawer.host === host && drawer.form === composer?.form &&
      drawer.projectKey === projectKey && drawer.threadId === activeThreadId && drawer.inThread === inThread) {
    drawer.align();
    return;
  }
  drawer?.dispose();
  drawer = createDrawer(host, project || undefined, composer, addTask, { inThread });
}

export function openProjectNotes() {
  if (!drawer?.root.isConnected) return false;
  drawer.open();
  return true;
}

export function stopProjectNotes() {
  closeJournalDialog?.();
  loading = registry = null;
  drawer?.dispose();
  drawer = null;
}
