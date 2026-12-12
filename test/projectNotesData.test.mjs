import assert from "node:assert/strict";
import { test } from "node:test";
import { projectNoteKey } from "../src/core/projectBoardData.js";
import { legacyEntryId, localDateKey, personalNotesKey, projectJournalKey, readJournal, updateJournal } from "../src/core/projectNotesData.js";

const project = { environmentId: "local", id: "project", workspaceRoot: "C:/sample" };

test("today uses the local date, including near midnight", () => {
  assert.equal(localDateKey(new Date(2026, 10, 29, 0, 1)), "2026-11-29");
});

test("journals stay with a project across checkout paths and keep personal entries separate", () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const key = projectJournalKey(project);
  const today = "2026-11-29";
  updateJournal(storage, key, project, today, { text: "Project journal" });
  updateJournal(storage, key, project, today, { pinned: true });
  updateJournal(storage, personalNotesKey, project, today, { text: "Personal diary" });
  assert.equal(key, projectJournalKey({ ...project, workspaceRoot: "C:/worktree" }));
  assert.notEqual(key, projectJournalKey({ ...project, environmentId: "other" }));
  assert.deepEqual(readJournal(storage, key, project), [{ id: today, text: "Project journal", pinned: true }]);
  assert.deepEqual(readJournal(storage, personalNotesKey, project), [{ id: today, text: "Personal diary", pinned: false }]);
});

test("an existing checkout note carries over once and clearing it does not reinstate it", () => {
  const oldKey = projectNoteKey(project.environmentId, project.workspaceRoot);
  const data = new Map([[oldKey, "Previous text"]]);
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const key = projectJournalKey(project);
  assert.deepEqual(readJournal(storage, personalNotesKey, project), []);
  assert.deepEqual(readJournal(storage, key, project), [{ id: legacyEntryId, text: "Previous text", pinned: false }]);
  updateJournal(storage, key, project, "2026-11-29", { text: "Today" });
  assert.ok(readJournal(storage, key, project).some(({ id, text }) => id === legacyEntryId && text === "Previous text"));
  updateJournal(storage, key, project, legacyEntryId, { text: "" });
  assert.equal(readJournal(storage, key, project).find(({ id }) => id === legacyEntryId).text, "");
  assert.equal(data.get(oldKey), "Previous text");
});
