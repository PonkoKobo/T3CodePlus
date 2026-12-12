import assert from "node:assert/strict";
import test from "node:test";
import { annotatedName, revisePrompt, draftImage, updateDraftImage } from "../src/core/annotate/draft.js";

const name = "example-annotated.png";
const chip = id => `![${name}](t3-context://v1/image/image_${id})`;
const notes = `Annotated ${name}:\nOld`;
const next = `Annotated ${name} (numbers match the marks on the image):\nNew\n- Mark 2: Example`;
const value = `Keep this ${chip("a")} \n\n${notes}\nOther text ${chip("b")} \n\n${notes}`;

test("repeated edits keep one annotated filename and can normalize older exports", () => {
  for (const input of ["example.jpg", name, "example-annotated-annotated.png"]) {
    assert.equal(annotatedName(input), name);
  }
  const oldName = "example-annotated-annotated.png";
  const oldNotes = notes.replace(name, oldName);
  const source = chip("a").replace(name, oldName) + "\n\n" + oldNotes;
  assert.equal(revisePrompt(source, "a", oldName, name, oldNotes, next), chip("a") + "\n\n" + next);
});

test("same-name images keep their own note blocks, surrounding prose and reference IDs", () => {
  const revised = revisePrompt(value, "a", name, name, notes, next);
  assert.equal(revised, value.replace(notes, next));
  assert.equal(revisePrompt(revised, "a", name, name, next, next), revised);
  assert.equal(revisePrompt(revised, "b", name, name, notes, ""), revised.slice(0, -notes.length - 2));
  assert.equal(revisePrompt(chip("a") + " trailing", "a", name, name, "", notes), chip("a") + " \n\n" + notes + "\n\ntrailing");
});

test("manual edits, missing or ambiguous references never trigger a broad replacement", () => {
  for (const prompt of [value.replace("Old", "Manual"), chip("b") + notes, value + chip("a"), chip("a") + notes + notes]) {
    assert.equal(revisePrompt(prompt, "a", name, name, notes, next), null);
  }
  assert.equal(revisePrompt(value, "a", name, name, "", next), null);
});

test("only a live editable preview can replace its attachment, and note-only edits skip upload", async t => {
  const reference = { id:"a", previewUrl:"blob:one", name };
  const props = { onCompactContext() {}, compactDisabled:false, composerImagesRef:{ current:[reference] },
    promptRef:{ current:value }, value, contextRecords:new Map(), editorRef:{ current:{
      readSnapshot:() => ({value:props.value, cursor:2, expandedCursor:2, contextIds:["image_a", "image_b"]}),
    } },
    onChange(text, cursor, expanded, literal, ids) {
      assert.deepEqual(ids, ["image_a", "image_b"]);
      props.promptRef.current = props.value = text;
    } };
  const editor = { __reactFiber$test:{memoizedProps:props} };
  globalThis.document = { querySelectorAll:() => [editor] };
  t.after(() => { delete globalThis.document; });
  let saves = 0;
  const edit = { save:async () => { saves++; return {src:"blob:two"}; } };
  assert.equal(draftImage(editor, reference.previewUrl, undefined), null);
  assert.equal(draftImage(editor, "blob:other", edit), null);
  const image = draftImage(editor, reference.previewUrl, edit);
  assert.equal(await updateDraftImage(editor, image, {name}, notes, next, () => true, false), "ok");
  assert.equal(props.value, value.replace(notes, next));
  assert.equal(await updateDraftImage(editor, image, {name}, notes, next, () => true, true), "conflict");
  assert.equal(await updateDraftImage(editor, image, {name}, next, notes, () => false, true), "stale");
  assert.equal(saves, 0);
  assert.equal(await updateDraftImage(editor, image, {name}, next, notes, () => true, true), "ok");
  assert.equal(saves, 1);
  assert.equal(props.value, value);
});
