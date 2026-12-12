import { projectNoteKey } from "./projectBoardData.js";

const JOURNAL_PREFIX = "t3p.project-journal.v1.";
export const personalNotesKey = "t3p.personal-journal.v1";
export const legacyEntryId = "previous-project-note";

export function projectJournalKey({ environmentId, id }) {
  return JOURNAL_PREFIX + JSON.stringify([environmentId, id]);
}

export function localDateKey(date = new Date()) {
  const twoDigits = (n) => String(n).padStart(2, "0");
  return [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join("-");
}

export function readJournal(storage, key, project) {
  const saved = storage.getItem(key);
  if (saved !== null) {
    const entries = JSON.parse(saved);
    if (!Array.isArray(entries)) throw new Error("Invalid journal.");
    return entries.filter((entry) => entry && typeof entry.text === "string" &&
      (entry.id === legacyEntryId || (typeof entry.id === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(entry.id) && Number.isFinite(Date.parse(entry.id + "T12:00:00")))) &&
      typeof entry.pinned === "boolean");
  }
  if (!project || key !== projectJournalKey(project)) return [];
  const previous = storage.getItem(projectNoteKey(project.environmentId, project.workspaceRoot));
  return previous?.trim() ? [{ id: legacyEntryId, text: previous, pinned: false }] : [];
}

export function updateJournal(storage, key, project, id, change) {
  const entries = readJournal(storage, key, project);
  const previous = entries.find((entry) => entry.id === id) ?? { id, text: "", pinned: false };
  const updated = { ...previous, ...change };
  const next = entries.filter((entry) => entry.id !== id);
  if (updated.text.trim() || id === legacyEntryId) next.push(updated);
  storage.setItem(key, JSON.stringify(next));
  return next;
}
