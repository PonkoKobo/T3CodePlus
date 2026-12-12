import assert from "node:assert/strict";
import test from "node:test";
import { exchangeNotes, notesDirectory } from "../src/core/projectNotesSync.js";
import {
  editNoteFields, initialNoteFields, mergeNoteFields, notesJournal, notesSummary,
} from "../src/core/projectNotesSyncData.js";

const desktop = "a".repeat(32);
const web = "b".repeat(32);

test("concurrent text survives and a later edit can resolve both versions", () => {
  const base = initialNoteFields("Original", [], desktop);
  const left = editNoteFields(base, base, { summary: "Desktop edit" }, desktop).fields;
  const right = editNoteFields(base, base, { summary: "Browser edit" }, web).fields;
  const both = mergeNoteFields(left, right);
  assert.deepEqual(mergeNoteFields(right, left), both);
  assert.match(notesSummary(both), /Desktop edit[\s\S]*Concurrent edit[\s\S]*Browser edit/);
  const resolved = editNoteFields(both, both, { summary: "Resolved" }, desktop).fields;
  assert.equal(notesSummary(mergeNoteFields(resolved, both)), "Resolved");
});

test("journal text, pinning and deletion merge independently across clients", () => {
  const id = "2026-11-30";
  const base = initialNoteFields("", [{ id, text: "Original", pinned: false }], desktop);
  const text = editNoteFields(base, base, { [id + ".text"]: "Updated" }, desktop).fields;
  const pin = editNoteFields(base, base, { [id + ".pinned"]: true }, web).fields;
  const both = mergeNoteFields(text, pin);
  assert.deepEqual(notesJournal(both), [{ id, text: "Updated", pinned: true }]);
  const deleted = editNoteFields(both, both, { [id + ".text"]: "", [id + ".pinned"]: false }, web).fields;
  assert.deepEqual(notesJournal(mergeNoteFields(deleted, both)), []);
});

test("an offline save is retried and a newer local edit stays queued during an upload", async () => {
  const files = new Map();
  const workspace = {
    read: async (path) => files.has(path) ? { contents: files.get(path) } : { exists: false },
    list: async () => ({ entries: [...files.keys()].map((path) => ({ path, kind: "file" })) }),
    async write(path, contents) {
      files.set(path, contents);
    },
  };
  let local = { fields: initialNoteFields("Initial", [], desktop), pending: "first" };
  const sync = (client = desktop) => exchangeNotes(workspace, client, () => local, (state) => { local = state; }, () => true);
  await sync();
  assert.equal(local.pending, null);

  local.fields = editNoteFields(local.fields, local.fields, { summary: "Offline edit" }, desktop).fields;
  local.pending = "offline";
  const write = workspace.write;
  workspace.write = async (path) => {
    files.set(path, "{");
    throw new Error("Disconnected");
  };
  await assert.rejects(sync(), /Disconnected/);
  assert.equal(local.pending, "offline");

  workspace.write = async (path, contents) => {
    await write(path, contents);
    local.fields = editNoteFields(local.fields, local.fields, { summary: "Newest edit" }, desktop).fields;
    local.pending = "new";
  };
  assert.match(await sync(), /could not be read/);
  assert.equal(local.pending, "new");
  workspace.write = write;
  await sync();
  assert.equal(local.pending, null);

  local = { fields: {}, pending: null };
  await sync(web);
  assert.equal(notesSummary(local.fields), "Newest edit");
  assert.equal(files.get(notesDirectory + "/.gitignore").split("\n")[1], "*");
  assert.equal(files.size, 3);
});
