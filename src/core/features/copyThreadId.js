import { svgIcon } from "../icons.js";
import { findPropsUp } from "../react.js";
import { toast } from "../styles.js";

const COPY = "[data-t3p-copy-thread-id]";
const SNOOZE = 'li[data-thread-item] button[data-slot="menu-trigger"][aria-haspopup="menu"]:has(svg.lucide-clock)';

function makeCopyButton(snooze) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.t3pCopyThreadId = "";
  button.className = snooze.className;
  button.title = "Copy thread ID";
  button.setAttribute("aria-label", button.title);
  const icon = svgIcon([
    "M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z",
    "M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1",
  ]);
  icon.setAttribute("width", "13");
  icon.setAttribute("height", "13");
  button.append(icon);
  // Sidebar cards handle activation, renaming and drag gestures on the parent.
  for (const type of ["pointerdown", "mousedown", "dblclick"]) {
    button.addEventListener(type, event => event.stopPropagation());
  }
  button.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") event.stopPropagation();
  });
  button.addEventListener("click", async event => {
    event.stopPropagation();
    // Read at click time. A recycled row may now refer to another chat, and
    // data-thread-item includes the environment prefix, which is not part of the ID.
    const row = button.closest("li[data-thread-item]");
    const props = findPropsUp(row, p => typeof p.thread?.id === "string" && typeof p.onSnooze === "function");
    const id = props?.thread.id;
    if (!id || !row.dataset.threadItem.endsWith(":" + id)) return toast("Couldn’t find this thread’s ID.");
    try {
      await navigator.clipboard.writeText(id);
      toast("Thread ID copied.", 1600);
    } catch {
      toast("Couldn’t copy the thread ID. Check clipboard access.");
    }
  });
  return button;
}

export const copyThreadId = {
  id: "copy-thread-id",
  title: "Copy thread ID",
  surfaces: ["web", "desktop"],
  sync() {
    const triggers = new Set(document.querySelectorAll(SNOOZE));
    for (const button of document.querySelectorAll(COPY)) {
      if (!triggers.has(button.nextElementSibling)) button.remove();
    }
    for (const snooze of triggers) {
      if (!snooze.previousElementSibling?.matches(COPY)) snooze.before(makeCopyButton(snooze));
    }
    return triggers.size ? "ok" : "idle";
  },
  stop() {
    for (const button of document.querySelectorAll(COPY)) button.remove();
  },
};
