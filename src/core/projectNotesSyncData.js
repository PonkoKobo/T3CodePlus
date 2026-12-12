import { legacyEntryId } from "./projectNotesData.js";

const entryId = "(?:\\d{4}-\\d{2}-\\d{2}|" + legacyEntryId + ")";
const journalField = new RegExp("^(" + entryId + ")\\.(text|pinned)$");
export const notesClientId = /^[a-f0-9]{32}$/;

export function newNotesClientId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")).join("");
}

function sameVersion(a, b) {
  return a.writer === b.writer && a.counter === b.counter;
}

// Each field tracks the edits it has seen. Concurrent values survive until
// a subsequent edit observes and replaces them.
function mergeField(left, right) {
  if (!left || !right) return left ?? right;
  const clock = { ...left.clock };
  for (const [writer, counter] of Object.entries(right.clock)) {
    clock[writer] = Math.max(clock[writer] ?? 0, counter);
  }
  const heads = left.heads.filter((head) =>
    (right.clock[head.writer] ?? 0) < head.counter || right.heads.some((other) => sameVersion(head, other)));
  heads.push(...right.heads.filter((head) => (left.clock[head.writer] ?? 0) < head.counter));
  return { clock, heads: heads.sort((a, b) => a.writer.localeCompare(b.writer)) };
}

export function mergeNoteFields(left, right) {
  const fields = { ...left };
  for (const [key, value] of Object.entries(right)) fields[key] = mergeField(fields[key], value);
  return fields;
}

export function editNoteFields(current, observed, changes, writer) {
  const edited = { ...observed };
  for (const [key, value] of Object.entries(changes)) {
    const clock = { ...observed[key]?.clock };
    const counter = Math.max(clock[writer] ?? 0, current[key]?.clock[writer] ?? 0) + 1;
    clock[writer] = counter;
    edited[key] = { clock, heads: [{ writer, counter, value }] };
  }
  return { fields: mergeNoteFields(current, edited), observed: edited };
}

function fieldText(field) {
  return [...new Set(field?.heads.map(({ value }) => value).filter((value) => value.trim()) ?? [])]
    .join("\n\n---\n\n**Concurrent edit**\n\n");
}

export function notesSummary(fields) {
  return fieldText(fields.summary);
}

export function notesJournal(fields) {
  const entries = new Map();
  for (const [key, field] of Object.entries(fields)) {
    const match = journalField.exec(key);
    if (!match) continue;
    const [, id, property] = match;
    const entry = entries.get(id) ?? { id, text: "", pinned: false };
    entry[property] = property === "text" ? fieldText(field) :
      field.heads.some(({ value }) => value);
    entries.set(id, entry);
  }
  return [...entries.values()].filter(({ id, text }) => text.trim() || id === legacyEntryId);
}

export function initialNoteFields(summary, journal, writer) {
  const changes = {};
  if (summary?.trim()) changes.summary = summary;
  for (const { id, text, pinned } of journal) {
    changes[id + ".text"] = text;
    if (pinned) changes[id + ".pinned"] = true;
  }
  return editNoteFields({}, {}, changes, writer).fields;
}

export function parseNoteSnapshot(contents) {
  const snapshot = JSON.parse(contents);
  if (snapshot?.version !== 1 || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 1 ||
      !snapshot.fields || Object.getPrototypeOf(snapshot.fields) !== Object.prototype) {
    throw new Error("Invalid Notes snapshot");
  }
  for (const [key, field] of Object.entries(snapshot.fields)) {
    const property = key === "summary" ? "text" : journalField.exec(key)?.[2];
    if (!property || !field?.clock || Object.getPrototypeOf(field.clock) !== Object.prototype ||
        !Array.isArray(field.heads) || !field.heads.length ||
        Object.entries(field.clock).some(([writer, counter]) =>
          !notesClientId.test(writer) || !Number.isSafeInteger(counter) || counter < 1) ||
        field.heads.some((head) => !head || typeof head.writer !== "string" || !notesClientId.test(head.writer) ||
          head.counter !== field.clock[head.writer] ||
          typeof head.value !== (property === "text" ? "string" : "boolean")) ||
        new Set(field.heads.map(({ writer }) => writer)).size !== field.heads.length) {
      throw new Error("Invalid Notes field");
    }
  }
  return snapshot;
}
