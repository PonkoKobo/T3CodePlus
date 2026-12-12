import assert from "node:assert/strict";
import { test } from "node:test";
import { boardCardSummary, boardCheckouts, boardTaskTitle, checkoutLabel, readBoardTasks } from "../src/core/projectBoardData.js";

test("turning a note into a task suggests only its first nonempty line as the editable title", () => {
  for (const prefix of ["## ", "- [x] ", "* ", "1. ", "2) [ ] "]) {
    const notes = "\n   " + prefix + "**Raise the title**\r\n\r\nCheck the skyline on phones.";
    const title = boardTaskTitle(notes);
    assert.equal(title, "Raise the title");
    assert.equal(boardCardSummary({ title, notes }), "Check the skyline on phones.");
    assert.equal(boardCardSummary({ title: "A different task", notes }), notes.trim().replace("\r\n\r\n", "\n").replace(/^[-*] /, "• "));
  }
  assert.equal(boardCardSummary({ title: "One line", notes: "One line" }), "");
  assert.equal(boardCardSummary({ title: "One", notes: "# One\n\nTwo\n\n- Three" }), "Two\n• Three");
  assert.equal(boardTaskTitle("   "), "");
  assert.equal(boardTaskTitle("#123 — keep ticket numbers"), "#123 — keep ticket numbers");
});

test("a long task title never cuts a surrogate pair or removes the rest of the note", () => {
  const start = "x".repeat(159);
  const notes = start + "🌅 more";
  const title = boardTaskTitle(notes);
  assert.equal(title, start);
  assert.equal(boardTaskTitle(start + "y more"), start + "y");
  assert.equal(boardCardSummary({ title, notes }), notes);
});

test("checkout labels expose paths only to resolve ambiguous project names", () => {
  const main = { title: "Afterglow", workspaceRoot: "/one", environmentId: "local" };
  const second = { ...main, workspaceRoot: "/two" };
  const remote = { ...main, environmentId: "remote" };
  assert.equal(checkoutLabel(main, [main]), "Afterglow");
  assert.equal(checkoutLabel(main, [main, second]), "Afterglow · /one");
  assert.equal(checkoutLabel(remote, [main, remote]), "Afterglow · /one · remote");
  assert.equal(checkoutLabel(second, [main, second], false), "/two");
});

test("grouped projects keep each checkout independent and prefer the representative", () => {
  const primary = { environmentId: "local", workspaceRoot: "C:/code/app" };
  const remote = { environmentId: "remote", workspaceRoot: "C:/code/app" };
  const worktree = { environmentId: "local", workspaceRoot: "C:/code/app-feature" };
  const [preferred, alternate, branch] = boardCheckouts({
    ...primary, memberProjects: [remote, worktree, primary, primary, {}],
  });
  assert.deepEqual([preferred.environmentId, alternate.environmentId, branch.workspaceRoot], [
    "local", "remote", "C:/code/app-feature",
  ]);
  assert.equal(new Set([preferred.key, alternate.key, branch.key]).size, 3);
  assert.equal(boardCheckouts(primary)[0].key, preferred.key);
  assert.equal(new Set([preferred.noteKey, alternate.noteKey, branch.noteKey]).size, 3);
  assert.equal(boardCheckouts(primary)[0].noteKey, preferred.noteKey);
});

test("project notes use a separate key and existing Kanban cards retain their original key", () => {
  const [checkout] = boardCheckouts({ environmentId: "local", workspaceRoot: "C:/code/app" });
  const task = { id: "1", title: "Review docs", notes: "", path: "README.md", status: "todo" };
  const legacyKey = 't3p.project-board.v1.["local","C:/code/app"]';
  const data = new Map([[legacyKey, JSON.stringify([task])]]);
  data.set(checkout.noteKey, "Focus on projects 1 and 3.\nPause project 2.");
  assert.deepEqual(readBoardTasks({ getItem: (key) => data.get(key) }, checkout.key), [task]);
});

test("board reads only the selected checkout and validates saved task fields", () => {
  const task = { id: "1", title: "Review docs", notes: "", path: "README.md", status: "todo" };
  const data = new Map([["one", JSON.stringify([task, null, { ...task, status: "invalid" }])], ["invalid", "{}"]]);
  const storage = { getItem: (key) => data.get(key) };
  assert.deepEqual(readBoardTasks(storage, "one"), [task]);
  assert.deepEqual(readBoardTasks(storage, "other"), []);
  assert.throws(() => readBoardTasks(storage, "invalid"), /Invalid project board/);
});
