import { findProjectComposer } from "./features/projectNotes.js";
import { loadBoardProjects } from "./projectBoardProjects.js";

export function activeCreditsProjectKey() {
  const props = findProjectComposer()?.props;
  return props?.activeProjectId && JSON.stringify([props.environmentId, props.activeProjectId]);
}

// The project folder both clients use to exchange relayed balances: the one open in the composer.
export async function activeCreditsWorkspace() {
  const props = findProjectComposer()?.props;
  if (!props?.activeProjectId) throw new Error("Open a project in T3 Code to reach the desktop.");
  const board = await loadBoardProjects();
  const project = board.getProjects().find(({ id, environmentId }) =>
    id === props.activeProjectId && environmentId === props.environmentId);
  if (!project) throw new Error("Couldn’t find the open project.");
  return { workspace: board.workspace(project) };
}
