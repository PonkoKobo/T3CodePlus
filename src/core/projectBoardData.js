export const BOARD_COLUMNS = [
  { id: "todo", title: "To do" },
  { id: "doing", title: "In progress" },
  { id: "done", title: "Done" },
];

const STORAGE_PREFIX = "t3p.project-board.v1.";
const NOTE_PREFIX = "t3p.project-board-note.v1.";
const validStatus = (status) => BOARD_COLUMNS.some(({ id }) => status === id);

export function projectNoteKey(environmentId, workspaceRoot) {
  return NOTE_PREFIX + JSON.stringify([environmentId, workspaceRoot]);
}

export function boardCheckouts(group) {
  const members = group.memberProjects?.length ? group.memberProjects : [group];
  const checkouts = new Map();
  for (const project of members) {
    const { environmentId, workspaceRoot, title, environmentLabel } = project;
    if (!environmentId || !workspaceRoot) continue;
    const key = STORAGE_PREFIX + JSON.stringify([environmentId, workspaceRoot]);
    checkouts.set(key, { key, noteKey: projectNoteKey(environmentId, workspaceRoot), environmentId, workspaceRoot, title, environmentLabel });
  }
  const preferred = [...checkouts.values()].find(({ environmentId, workspaceRoot }) =>
    environmentId === group.environmentId && workspaceRoot === group.workspaceRoot);
  if (preferred) checkouts.delete(preferred.key);
  return preferred ? [preferred, ...checkouts.values()] : [...checkouts.values()];
}

// Keep paths available for disambiguation without crowding ordinary project pickers.
export function checkoutLabel(project, projects, includeTitle = true) {
  const { title, environmentLabel, workspaceRoot } = project;
  const label = [includeTitle && title, environmentLabel].filter(Boolean).join(" · ");
  const matches = projects.filter(other => (!includeTitle || title === other.title) &&
    environmentLabel === other.environmentLabel);
  const duplicatePath = matches.some(other => other !== project && other.workspaceRoot === workspaceRoot);
  return [label, (!label || matches.length > 1) && workspaceRoot, duplicatePath && project.environmentId]
    .filter(Boolean).join(" · ");
}

// Keep the note intact. Only the editable title suggestion loses Markdown punctuation.
export function boardTaskTitle(note) {
  const first = note.trim().split(/\r?\n/, 1)[0];
  const title = first.replace(/^#{1,6}\s+/, "").replace(/^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, "")
    .replace(/^\*\*(.+)\*\*$/, "$1").trim();
  return title.length <= 160 ? title : title.slice(0, 160).replace(/[\uD800-\uDBFF]$/, "").trimEnd();
}

export function boardCardSummary(task) {
  const text = task.notes.trim();
  const [first] = text.split(/\r?\n/, 1);
  const repeatsTitle = first.length <= 160 && boardTaskTitle(first) === task.title;
  const preview = repeatsTitle ? text.slice(first.length).trimStart() : text;
  return preview.replace(/\r?\n(?:[ \t]*\r?\n)+/g, "\n").replace(/^[-*+][ \t]+/gm, "• ");
}

export function readBoardTasks(storage, key) {
  const value = JSON.parse(storage.getItem(key) ?? "[]");
  if (!Array.isArray(value)) throw new Error("Invalid project board.");
  return value.filter((task) => typeof task?.id === "string" && typeof task.title === "string" &&
    typeof task.notes === "string" && typeof task.path === "string" && validStatus(task.status));
}
