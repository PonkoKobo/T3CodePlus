import { svgIcon } from "../icons.js";
import { BOARD_COLUMNS, boardCardSummary, boardCheckouts, boardTaskTitle, checkoutLabel, readBoardTasks } from "../projectBoardData.js";
import { listBoardProjects } from "../projectBoardProjects.js";
import { findPropsUp } from "../react.js";
import { toast } from "../styles.js";
import { findProjectComposer, openJournalDialog, stopProjectNotes, syncProjectNotes } from "./projectNotes.js";

const PROJECT_ROW = 'li[data-testid="sidebar-project-folder"]';
const boardIcon = () => svgIcon(["M4 4h16v16H4z", "M9 4v10", "M15 4v7"]);
const plusIcon = () => svgIcon(["M12 5v14M5 12h14"]);
const statusIcons = {
  todo: ["M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0"],
  doing: ["M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0", "M12 7v5l3 2"],
  done: ["M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0", "m8 12 3 3 5-6"],
};
let openDialog = null;
let scheduleProjectBoardSync;

function node(tag, className, ...children) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
}

function button(label, action, className = "t3p-btn") {
  const element = node("button", className, label);
  element.type = "button";
  element.addEventListener("click", action);
  return element;
}

function statusPicker(label, status) {
  const select = node("select", "t3p-board-input");
  select.setAttribute("aria-label", label);
  for (const column of BOARD_COLUMNS) {
    const option = node("option", "", column.title);
    option.value = column.id;
    select.append(option);
  }
  select.value = status;
  return select;
}

function showBoard(group, trigger, allProjects = false, taskNote) {
  const checkouts = boardCheckouts(group);
  if (!checkouts.length) return toast("No project folder is available for this row.");
  openDialog?.dispose();

  let checkout = checkouts[0];
  let dragged = null;
  let editing = false;
  const dialog = node("dialog", "t3p-project-board");
  dialog.dataset.t3pProjectBoard = "";
  dialog.setAttribute("aria-labelledby", "t3p-project-board-title");
  const title = node("h2", "");
  title.id = "t3p-project-board-title";
  const close = button("", () => dialog.close(), "t3p-board-icon");
  close.append(svgIcon(["M6 6l12 12M6 18 18 6"]));
  close.ariaLabel = "Close";
  close.title = "Close board (Esc)";
  const name = node("span", "t3p-board-kind", "Project board");
  const info = node("div", "t3p-board-heading", name, title);
  const add = button("Add task", () => showEditor(), "t3p-btn t3p-board-primary");
  add.prepend(plusIcon());
  const header = node("header", "t3p-board-header", boardIcon(), info, add, close);
  const checkoutPicker = node("select", "t3p-board-input t3p-board-checkouts");
  checkoutPicker.setAttribute("aria-label", allProjects ? "Project" : "Project checkout");
  const search = node("input", "t3p-board-input");
  search.type = "search";
  search.setAttribute("aria-label", "Search tasks");
  search.placeholder = "Search tasks";
  const filter = node("label", "t3p-board-filter", svgIcon(["M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0", "m15 15 6 6"]), search);
  const progress = node("progress", "t3p-board-progress");
  progress.setAttribute("aria-label", "Tasks completed");
  const count = node("span", "t3p-board-muted");
  const tally = node("div", "t3p-board-tally", count, progress);
  const toolbar = node("div", "t3p-board-toolbar", ...(checkouts.length > 1 ? [checkoutPicker] : []), filter, tally);
  const taskContent = node("div", "t3p-board-task-content");
  const feedback = node("p", "t3p-board-muted");
  feedback.setAttribute("role", "status");
  const boardPanel = node("section", "t3p-board-tasks", taskContent, feedback);
  boardPanel.id = "t3p-board-kanban";
  boardPanel.setAttribute("aria-label", "Kanban");
  dialog.append(header, toolbar, boardPanel);
  search.addEventListener("input", () => renderBoard());
  dialog.addEventListener("cancel", event => {
    if (editing) {
      event.preventDefault();
      taskContent.querySelector("[data-cancel]")?.click();
    } else if (search.value) {
      event.preventDefault();
      search.value = "";
      renderBoard();
      search.focus();
    }
  });

  for (const [index, item] of checkouts.entries()) {
    const option = node("option", "", checkoutLabel(item, checkouts, allProjects));
    option.title = item.workspaceRoot;
    option.value = String(index);
    checkoutPicker.append(option);
  }
  checkoutPicker.addEventListener("change", () => {
    checkout = checkouts[Number(checkoutPicker.value)];
    openCheckout();
  });

  function writeTask(id, update) {
    try {
      const tasks = readBoardTasks(localStorage, checkout.key);
      const previous = tasks.find((task) => task.id === id);
      const next = update(previous);
      const updated = previous
        ? tasks.flatMap((task) => task.id === id ? (next ? [next] : []) : [task])
        : next ? [...tasks, next] : tasks;
      localStorage.setItem(checkout.key, JSON.stringify(updated));
      return true;
    } catch {
      feedback.textContent = "Couldn’t save the task board in this profile.";
      return false;
    }
  }

  function moveTask(id, status, focusStatus = true) {
    if (writeTask(id, (task) => task ? { ...task, status } : null)) {
      renderBoard(id, focusStatus);
      feedback.textContent = `Moved task to ${BOARD_COLUMNS.find((column) => column.id === status).title}.`;
    } else {
      const message = feedback.textContent;
      renderBoard(id, true);
      feedback.textContent = message;
    }
  }

  function renderBoard(focusId, focusStatus = false) {
    editing = false;
    dragged = null;
    delete dialog.dataset.editing;
    toolbar.hidden = false;
    checkoutPicker.disabled = false;
    feedback.textContent = "";
    let tasks;
    try {
      tasks = readBoardTasks(localStorage, checkout.key);
    } catch {
      add.hidden = true;
      taskContent.replaceChildren();
      feedback.textContent = "Couldn’t open the saved task board in this profile.";
      return;
    }
    add.hidden = false;
    const done = tasks.filter(task => task.status === "done").length;
    const query = search.value.trim().toLowerCase();
    const results = query ? tasks.filter(task => [task.title, task.notes, task.path].some(text => text.toLowerCase().includes(query))) : tasks;
    count.textContent = query ? results.length + " of " + tasks.length + " shown" : done + " of " + tasks.length + " done";
    progress.hidden = !tasks.length || Boolean(query);
    progress.max = tasks.length || 1;
    progress.value = done;
    let focusTarget = null;
    const columns = node("div", "t3p-board-columns");
    for (const { id, title: label } of BOARD_COLUMNS) {
      const entries = results.filter(({ status }) => status === id);
      const create = () => showEditor(undefined, "", id);
      const quick = button("", create, "t3p-board-icon");
      quick.append(plusIcon());
      quick.ariaLabel = quick.title = "Add task to " + label;
      const heading = node("h4", "", svgIcon(statusIcons[id]), label, node("span", "t3p-board-count", String(entries.length)), quick);
      const column = node("section", "t3p-board-column", heading);
      column.setAttribute("aria-label", label);
      column.dataset.status = id;
      column.addEventListener("dragover", (event) => {
        if (!dragged || dragged.status === id) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        column.classList.add("t3p-board-drop");
      });
      column.addEventListener("dragleave", (event) => {
        if (!column.contains(event.relatedTarget)) column.classList.remove("t3p-board-drop");
      });
      column.addEventListener("drop", (event) => {
        if (!dragged || dragged.status === id) return;
        event.preventDefault();
        moveTask(dragged.id, id, false);
        dragged = null;
      });
      if (!entries.length) {
        if (query) column.append(node("p", "t3p-board-muted t3p-board-empty", "No matching tasks"));
        else {
          const first = button("Add a task", create, "t3p-board-empty");
          first.prepend(plusIcon());
          first.ariaLabel = "Create a task in " + label;
          column.append(first);
        }
      }
      for (const task of entries) {
        const edit = button("", () => showEditor(task), "t3p-board-card-title");
        edit.ariaLabel = task.title;
        edit.title = "Edit " + task.title;
        edit.append(node("strong", "", task.title));
        const summary = boardCardSummary(task);
        if (summary) edit.append(node("span", "t3p-board-card-notes", summary));
        if (task.path) {
          const path = node("code", "t3p-board-card-path", svgIcon(["M5 3h9l5 5v13H5z", "M13 3v6h6"]), node("span", "", task.path));
          path.title = task.path;
          edit.append(path);
        }
        const status = statusPicker("Status for " + task.title, task.status);
        status.title = "Move task · " + label;
        status.addEventListener("change", () => moveTask(task.id, status.value));
        const mover = node("label", "t3p-board-move", svgIcon(["M4 12h.1M12 12h.1M20 12h.1"], "3.5"), status);
        const card = node("article", "t3p-board-card", edit, mover);
        card.draggable = true;
        card.addEventListener("dragstart", (event) => {
          dragged = task;
          card.dataset.dragging = "";
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", task.id);
        });
        card.addEventListener("dragend", () => {
          dragged = null;
          delete card.dataset.dragging;
          columns.querySelectorAll(".t3p-board-drop").forEach((element) => element.classList.remove("t3p-board-drop"));
        });
        column.append(card);
        if (task.id === focusId) focusTarget = focusStatus ? status : edit;
      }
      columns.append(column);
    }
    taskContent.replaceChildren(columns);
    if (focusId) (focusTarget ?? add).focus();
  }

  function showEditor(task, initialNotes = "", initialStatus = "todo") {
    editing = true;
    feedback.textContent = "";
    add.hidden = true;
    toolbar.hidden = true;
    dialog.dataset.editing = "";
    checkoutPicker.disabled = true;
    const form = node("form", "t3p-board-form");
    const titleInput = node("input", "t3p-board-input");
    titleInput.required = true;
    titleInput.maxLength = 160;
    titleInput.value = task?.title ?? boardTaskTitle(initialNotes);
    titleInput.placeholder = "What needs doing?";
    const notes = node("textarea", "t3p-board-input");
    notes.placeholder = "Add details or a checklist";
    notes.maxLength = 6000;
    notes.value = task?.notes ?? initialNotes;
    notes.rows = Math.max(4, Math.min(8, notes.value.split("\n").length));
    const path = node("input", "t3p-board-input");
    path.maxLength = 1000;
    path.placeholder = "e.g. src/index.js";
    path.value = task?.path ?? "";
    const status = statusPicker("Task status", task?.status ?? initialStatus);
    const submit = node("button", "t3p-btn t3p-board-primary", "Save task");
    submit.type = "submit";
    const cancel = button("Cancel", () => {
      renderBoard(task?.id);
      if (!task) add.focus();
    });
    cancel.dataset.cancel = "";
    const actions = node("div", "t3p-board-form-actions", cancel, submit);
    const field = (label, input) => node("label", "", label, input);
    form.append(node("h4", "", task ? "Edit task" : "New task"),
      node("div", "t3p-board-pair", field("Title", titleInput), field("Status", status)),
      field("Notes (optional)", notes), field("File path (optional)", path), actions);
    titleInput.addEventListener("input", () => titleInput.setCustomValidity(""));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = titleInput.value.trim();
      if (!name) {
        titleInput.setCustomValidity("Enter a task title.");
        titleInput.reportValidity();
        return;
      }
      const id = task?.id ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(16).padStart(8, "0")).join("");
      if (writeTask(id, (previous) => {
        if (task && !previous) throw new Error("Task was deleted in another window.");
        return { id, title: name, notes: notes.value.trim(), path: path.value.trim(), status: status.value };
      })) {
        search.value = "";
        renderBoard(id);
        feedback.textContent = "Task saved.";
      }
    });
    if (task) {
      const remove = button("Delete task", () => {
        remove.hidden = true;
        const keep = button("Keep task", () => {
          confirm.remove();
          keep.remove();
          remove.hidden = false;
          remove.focus();
        });
        const confirm = button("Confirm delete", () => {
          if (!writeTask(task.id, () => null)) return;
          renderBoard();
          add.focus();
          feedback.textContent = "Task deleted.";
        });
        confirm.classList.add("t3p-board-danger");
        actions.prepend(confirm, keep);
        keep.focus();
      });
      remove.classList.add("t3p-board-danger");
      actions.prepend(remove);
    }
    taskContent.replaceChildren(form);
    titleInput.focus();
    if (initialNotes) titleInput.select();
  }

  function openCheckout() {
    title.textContent = (allProjects ? checkout.title : group.displayName ?? group.title) || "Project board";
    info.title = checkoutPicker.title = checkout.workspaceRoot;
    search.value = "";
    renderBoard();
  }

  const onStorage = (event) => {
    if (!editing && (event.key === checkout.key || event.key === null)) renderBoard();
  };
  function dispose() {
    if (openDialog?.dialog !== dialog) return;
    openDialog = null;
    window.removeEventListener("storage", onStorage);
    dialog.remove();
    if (trigger.isConnected) trigger.focus();
  }
  openDialog = { dialog, dispose };
  dialog.addEventListener("close", dispose);
  window.addEventListener("storage", onStorage);
  document.body.append(dialog);
  dialog.showModal();
  openCheckout();
  if (taskNote) showEditor(undefined, taskNote);
}

export function boardActions({ dismiss, trigger }) {
  const launch = button("Open project board…", async () => {
    launch.disabled = true;
    try {
      const projects = await listBoardProjects();
      if (!launch.isConnected) return;
      if (!projects.length) return toast("Add a project in T3 Code to open its board.");
      const current = document.querySelector('[data-sidebar-row][aria-current="true"], [data-sidebar-row][aria-current="page"]');
      const props = current && findPropsUp(current, (value) => value.project?.workspaceRoot, 10);
      const selected = props?.project;
      const composer = findProjectComposer()?.props;
      const preferred = projects.find((project) => project.id === composer?.activeProjectId &&
        project.environmentId === composer?.environmentId) ?? projects.find((project) => project.id === selected?.id &&
        project.environmentId === selected?.environmentId) ?? projects[0];
      dismiss();
      showBoard({ ...preferred, memberProjects: projects }, trigger, true);
    } catch {
      toast("Couldn’t load T3 Code’s project list.");
    } finally {
      launch.disabled = false;
    }
  });
  launch.classList.add("t3p-board-menu-action");
  const journal = button("Open journal…", async () => {
    dismiss();
    try {
      await openJournalDialog(trigger, (project, control, text) => showBoard(project, control, false, text));
    } catch {
      toast("Couldn’t open the journal. Try again once the project list loads.");
    }
  });
  journal.classList.add("t3p-board-menu-action");
  return { launch, journal };
}

export const projectBoard = {
  id: "project-board",
  title: "Project notes and Kanban tasks",
  surfaces: ["web", "desktop"],
  init({ resync: schedule }) { scheduleProjectBoardSync = schedule; },
  settings(options) {
    const { launch, journal } = boardActions(options);
    const actions = document.createDocumentFragment();
    actions.append(launch, journal);
    return actions;
  },
  sync() {
    syncProjectNotes(scheduleProjectBoardSync, (project, trigger, text) => showBoard(project, trigger, false, text));
    let found = false;
    for (const row of document.querySelectorAll(PROJECT_ROW)) {
      const nativeAction = row.querySelector("button[data-sidebar-action-for]");
      if (!nativeAction) continue;
      found = true;
      const existing = row.querySelector("[data-t3p-project-board-open]");
      if (existing?.parentElement === nativeAction.parentElement) continue;
      existing?.remove();
      const open = button("", (event) => {
        event.stopPropagation();
        const control = row.querySelector('button[data-sidebar-row^="folder:"]');
        const props = findPropsUp(control ?? row, (value) => value.group?.workspaceRoot, 12);
        if (!props) return toast("Couldn’t read this project. Try again when the sidebar finishes loading.");
        showBoard(props.group, open);
      }, nativeAction.className);
      open.dataset.t3pProjectBoardOpen = "";
      open.title = "Open project board";
      const name = row.querySelector('[data-sidebar-row^="folder:"] > .truncate')?.textContent.trim();
      open.ariaLabel = name ? `Open project board · ${name}` : "Open project board";
      open.setAttribute("aria-haspopup", "dialog");
      open.append(boardIcon());
      for (const type of ["pointerdown", "mousedown", "touchstart"]) {
        open.addEventListener(type, (event) => event.stopPropagation());
      }
      nativeAction.parentElement.prepend(open);
    }
    return found || document.querySelector("[data-t3p-loaded]") ? "ok" : "idle";
  },
  stop() {
    stopProjectNotes();
    openDialog?.dispose();
    document.querySelectorAll("[data-t3p-project-board-open]").forEach((element) => element.remove());
  },
};
