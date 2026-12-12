import { findComposer } from "../composer.js";
import { findPropsUp } from "../react.js";

export function annotatedName(name) {
  const stem = name.replace(/\.[a-z0-9]+$/i, "").replace(/(?:-annotated)+$/i, "")
    .replace(/[^\w.-]+/g, "-").slice(0, 60) || "image";
  return `${stem}-annotated.png`;
}

export function draftImages(editor) {
  const composer = findComposer();
  return composer && composer.editor === editor ? composer.props.composerImagesRef?.current ?? [] : [];
}

// The expanded preview's edit.save is already bound to this attachment's ID.
// Never infer a replacement from a filename, or from the pixels of a sent image.
export function draftImage(editor, src, edit) {
  if (typeof edit?.save !== "function") return null;
  const matches = draftImages(editor).filter(image => image.previewUrl === src);
  const image = matches.length === 1 ? matches[0] : matches.find(item => edit.file && item.file === edit.file);
  return image?.id ? { id:image.id, src, save:edit.save } : null;
}

// T3 stores the image chip in the Markdown source. Limit changes to its own
// section, even when two pictures have the same name and identical notes.
export function revisePrompt(value, id, name, fileName, previous, next) {
  const ref = `](t3-context://v1/image/image_${id})`;
  const at = value.indexOf(ref);
  if (at < 0 || value.lastIndexOf(ref) !== at) return null;
  const end = at + ref.length;
  const tail = value.slice(end);
  const boundary = tail.search(/!\[[^\n]*?\]\(t3-context:\/\/v1\/image\//);
  const section = boundary < 0 ? tail : tail.slice(0, boundary);
  const label = `![${name}`;
  let prefix = value.slice(0, end);
  if (name !== fileName && prefix.endsWith(label + ref)) {
    prefix = prefix.slice(0, at - label.length) + `![${fileName}` + ref;
  }
  if (previous === next) return prefix + tail;
  if (previous) {
    const start = section.indexOf(previous);
    // A manually edited block is never safe to overwrite.
    if (start < 0 || section.lastIndexOf(previous) !== start) return null;
    const from = !next && section.slice(0, start).endsWith("\n\n") ? start - 2 : start;
    return prefix + tail.slice(0, from) + next + tail.slice(start + previous.length);
  }
  if (section.includes(`Annotated ${name}:`) || section.includes(`Annotated ${name} (numbers match`)) return null;
  const space = tail.match(/^[ \t]*/)[0];
  const rest = tail.slice(space.length);
  return prefix + space + "\n\n" + next + (rest && !rest.startsWith("\n") ? "\n\n" : "") + rest;
}

function readDraft(editor) {
  const props = findPropsUp(editor, p => typeof p.editorRef?.current?.readSnapshot === "function"
    && typeof p.onChange === "function" && "contextRecords" in p);
  if (!props || props.disabled) return null;
  const snapshot = props.editorRef.current.readSnapshot();
  if (typeof snapshot?.value !== "string" || snapshot.value !== props.value || !Array.isArray(snapshot.contextIds)) return null;
  return { props, snapshot };
}

export async function updateDraftImage(editor, image, file, previous, next, isCurrent, redraw) {
  const current = () => isCurrent() && draftImages(editor).find(item => item.id === image.id);
  const original = current();
  if (!original || original.previewUrl !== image.src) return "stale";
  const draft = readDraft(editor);
  if (!draft) return "stale";
  const value = revisePrompt(draft.snapshot.value, image.id, original.name, file.name, previous, next);
  if (value === null) return "conflict";
  if (redraw || file.name !== original.name) {
    const result = await image.save(file);
    if (!result?.src) return "failed";
    image.src = result.src;
    if (!isCurrent()) return "stale";
  }
  if (value === draft.snapshot.value) return "ok";
  // Saving can yield while T3 processes the PNG. Re-read the controlled editor
  // before writing, and retain all context IDs (other attachments, citations, etc).
  const live = readDraft(editor);
  if (!live || !current() || live.snapshot.value !== draft.snapshot.value) return "partial";
  const { props, snapshot } = live;
  props.onChange(value, snapshot.cursor, snapshot.expandedCursor, props.literalText, snapshot.contextIds, false);
  return findComposer()?.props.promptRef?.current === value ? "ok" : "partial";
}
