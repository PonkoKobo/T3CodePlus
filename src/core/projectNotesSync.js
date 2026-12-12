import { loadBoardProjects } from "./projectBoardProjects.js";
import { projectJournalKey, readJournal } from "./projectNotesData.js";
import {
  editNoteFields, initialNoteFields, mergeNoteFields, newNotesClientId, notesClientId, parseNoteSnapshot,
} from "./projectNotesSyncData.js";

export const notesDirectory = ".t3plus-notes";
const ignorePath = notesDirectory + "/.gitignore";
const ignoreContents = "# T3CodePlus Project Notes\n*\n";
const snapshotName = /^([a-f0-9]{32})-([01])\.json$/;
const clientKey = "t3p.notes-sync-client.v1";
const maxSnapshotBytes = 1024 * 1024;
let documentId;

export async function exchangeNotes(workspace, client, readLocal, updateLocal, isEnabled) {
  const ignore = await workspace.read(ignorePath);
  if (ignore.exists === false) {
    if (!isEnabled()) return;
    await workspace.write(ignorePath, ignoreContents);
  } else if (ignore.truncated || ignore.contents.replaceAll("\r\n", "\n") !== ignoreContents) {
    throw new Error("The project’s Notes folder already exists with a different .gitignore.");
  }

  const list = await workspace.list(notesDirectory);
  if (list.truncated) throw new Error("The project’s Notes folder listing was incomplete.");
  const paths = list.entries.filter(({ kind, path }) =>
    kind === "file" && path.startsWith(notesDirectory + "/") && snapshotName.test(path.slice(notesDirectory.length + 1)));

  let remote = {};
  let revision = 0;
  let unreadable = false;
  for (let start = 0; start < paths.length; start += 8) {
    const snapshots = await Promise.all(paths.slice(start, start + 8).map(async ({ path }) => {
      // A connection failure aborts this round. A partially written slot can
      // be skipped because the preceding slot is still readable.
      const file = await workspace.read(path);
      if (file.exists === false) return;
      try {
        if (file.truncated) throw new Error();
        return { snapshot: parseNoteSnapshot(file.contents), path };
      } catch {
        unreadable = true;
      }
    }));
    for (const item of snapshots.filter(Boolean)) {
      remote = mergeNoteFields(remote, item.snapshot.fields);
      if (item.path.startsWith(notesDirectory + "/" + client + "-")) {
        revision = Math.max(revision, item.snapshot.revision);
      }
    }
  }
  if (!isEnabled()) return;
  const local = readLocal();
  const fields = mergeNoteFields(local.fields, remote);
  updateLocal({ ...local, fields });
  if (local.pending) {
    const next = revision + 1;
    const contents = JSON.stringify({ version: 1, revision: next, fields });
    if (new TextEncoder().encode(contents).byteLength > maxSnapshotBytes) {
      throw new Error("These Notes exceed the host’s 1 MiB file limit.");
    }
    await workspace.write(`${notesDirectory}/${client}-${next % 2}.json`, contents);
    const latest = readLocal();
    if (latest.pending === local.pending) updateLocal({ ...latest, pending: null });
  }
  return unreadable ? "Some host copies could not be read." : "";
}

export function createProjectNotesSync(project, onChange) {
  const journalKey = projectJournalKey(project);
  const key = journalKey + ".sync.v1";
  let timer;
  let running = false;
  let status = "";
  let disposed = false;
  let workspace;

  function read() {
    const saved = localStorage.getItem(key);
    return saved === null ? null : JSON.parse(saved);
  }

  function update(state) {
    const value = JSON.stringify(state);
    if (value === localStorage.getItem(key)) return;
    localStorage.setItem(key, value);
    window.dispatchEvent(new CustomEvent("t3p:notes-sync", { detail: key }));
  }

  function writer() {
    return documentId ??= newNotesClientId();
  }

  function client() {
    if (!navigator.locks) return writer();
    const saved = localStorage.getItem(clientKey);
    if (notesClientId.test(saved)) return saved;
    const id = newNotesClientId();
    localStorage.setItem(clientKey, id);
    return id;
  }

  async function refresh() {
    clearTimeout(timer);
    timer = undefined;
    if (running) return;
    let retry = false;
    try {
      if (!read()?.enabled) return;
      running = true;
      if (!disposed) onChange(false);
      const exchange = async () => {
        if (!read()?.enabled) return;
        workspace ??= (await loadBoardProjects()).workspace(project);
        return exchangeNotes(workspace, client(), read, update, () => read()?.enabled);
      };
      const warning = await (navigator.locks ? navigator.locks.request(key, exchange) : exchange());
      status = warning || "";
      retry = true;
    } catch (error) {
      status = error.message || "Couldn’t reach the project folder.";
    } finally {
      running = false;
      if (!disposed) onChange(false);
      if (retry && read()?.enabled && read()?.pending) schedule();
    }
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(refresh, 700);
  }

  function changed(event) {
    if ((event.type === "storage" ? event.key : event.detail) === key) onChange(true);
  }

  window.addEventListener("storage", changed);
  window.addEventListener("t3p:notes-sync", changed);
  return {
    read,
    label(state) {
      if (!state?.enabled) return state ? "Sync paused · saved on this device" : "";
      if (running) return "Syncing project notes…";
      if (status) return status + " Notes are kept on this device.";
      if (state.pending) return "Saved on this device · waiting to sync";
      return "Synced with project folder";
    },
    setEnabled(enabled) {
      const state = read();
      if (!state && enabled) {
        const fields = initialNoteFields(localStorage.getItem(journalKey + ".notes"),
          readJournal(localStorage, journalKey, project), writer());
        update({ enabled, fields, pending: Object.keys(fields).length ? newNotesClientId() : null });
      } else if (state) {
        update({ ...state, enabled });
      }
      if (enabled) refresh();
      else clearTimeout(timer);
    },
    save(observed, changes) {
      const state = read();
      const edited = editNoteFields(state.fields, observed, changes, writer());
      update({ ...state, fields: edited.fields, pending: newNotesClientId() });
      if (state.enabled) schedule();
      return edited;
    },
    refresh,
    dispose() {
      disposed = true;
      window.removeEventListener("storage", changed);
      window.removeEventListener("t3p:notes-sync", changed);
      if (timer !== undefined) refresh();
    },
  };
}
