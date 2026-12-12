import { findComposer } from "./composer.js";
import { EFFORT_KEY_RANGE } from "./effortKeys.js";
import { annotateIcon, galleryIcon, svgIcon } from "./icons.js";
import { trapTab } from "./interactions.js";
import { directionKey, effortDirection, layoutKey, layouts, savePreference, switcherLayout } from "./switcherPreferences.js";
import { parseShortcut } from "./quickLauncherKeys.js";
import { listBoardProjects } from "./projectBoardProjects.js";
import { toast } from "./styles.js";
import { galleryGroups, showGallery } from "./features/imageGallery.js";
import { openProjectNotes } from "./features/projectNotes.js";
import { boardActions } from "./features/projectBoard.js";
import { manageFavorites } from "./features/arrangeFavorites.js";
import { configuredLaunchers } from "./features/quickLauncher.js";
import { pickScreenshot } from "./annotate/screenshot.js";

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  if (tag === "button") el.type = "button";
  return el;
}

function keycap(label) {
  return node("kbd", "t3p-key", label);
}

const group = (title) => {
  const section = node("section", "t3p-panel-section");
  section.append(node("h3", "t3p-menu-subheading", title));
  return section;
};

function action(parent, icon, name, hint, shortcut, run, enabled = true) {
  const button = typeof run === "function" ? node("button") : run;
  button.className = "t3p-tool";
  button.disabled = !enabled;
  button.dataset.searchItem = "";
  const label = node("span", "t3p-tool-text");
  label.append(node("strong", "", name), node("small", "", enabled ? hint : "Enable in Settings"));
  const symbol = node("span", "t3p-tool-icon");
  symbol.append(icon);
  button.replaceChildren(symbol, label);
  if (shortcut) button.append(keycap(shortcut));
  else button.append(svgIcon(["m9 6 6 6-6 6"]));
  if (typeof run === "function") button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    try { await run(); }
    catch { toast(`Couldn't open ${name}. Try again when T3 has finished loading.`); }
    finally { button.disabled = false; }
  });
  parent.append(button);
  return button;
}

async function galleryOptions() {
  const groups = galleryGroups();
  const { activeProjectId, environmentId } = findComposer()?.props ?? {};
  const current = groups.find(group => group.memberProjectRefs.some(ref =>
    ref.projectId === activeProjectId && ref.environmentId === environmentId));
  if (current) return [current];
  if (!groups.length || activeProjectId) {
    try {
      const projects = await listBoardProjects();
      const list = projects.map(p => ({
        title: p.title, memberProjectRefs: [{ projectId: p.id, environmentId: p.environmentId }],
      }));
      const selected = projects.findIndex(p => p.id === activeProjectId && p.environmentId === environmentId);
      if (selected >= 0) return [list[selected]];
      if (list.length) return list;
    } catch { /* The grouped sidebar can still be used on older builds. */ }
  }
  return groups;
}

const altKey = () => /Mac/i.test(navigator.platform) ? "Option" : "Alt";

function switcherSettings() {
  const section = group("Switcher layouts");
  section.classList.add("t3p-layouts");
  section.firstElementChild.append(node("span", "", "This device"));
  const icons = {
    wheel: ["M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0", "M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0", "M12 3v6m0 6v6M3 12h6m6 0h6"],
    vertical: ["M4 5h16M4 12h16M4 19h16"],
    horizontal: ["M5 4v16M12 4v16M19 4v16"],
    up: ["M12 20V4m-7 7 7-7 7 7"], down: ["M12 4v16m-7-7 7 7 7-7"],
  };
  function choices(key, title, shortcut, values, current, changed) {
    const row = node("div", "t3p-layout-row");
    row.dataset.searchItem = "";
    row.dataset.searchTerms = key === directionKey ? "effort direction scroll" : "circular radial list bar";
    row.setAttribute("role", "radiogroup");
    row.setAttribute("aria-label", key === directionKey ? title : title + " layout");
    const caption = node("div", "t3p-layout-caption", title);
    if (shortcut) caption.append(keycap(shortcut));
    const options = node("div", "t3p-layout-options");
    for (const [value, text] of Object.entries(values)) {
      const label = node("label");
      const input = node("input");
      input.type = "radio";
      input.name = key;
      input.value = value;
      input.checked = value === current;
      input.onchange = () => {
        if (!input.checked) return;
        if (!savePreference(key, value)) toast("This setting will reset when you reload.");
        changed?.();
      };
      label.append(input, svgIcon(icons[value]), node("span", "", text));
      options.append(label);
    }
    row.append(caption, options);
    section.append(row);
    return row;
  }
  for (const [kind, title, key] of [
    ["models", "Models", "Ctrl+" + altKey()], ["projects", "Projects", "Ctrl+Shift"], ["effort", "Effort", altKey()],
  ]) {
    choices(layoutKey(kind), title, key, layouts, switcherLayout(kind), kind === "effort" ? updateDirection : null);
  }
  const direction = choices(directionKey, "Effort direction", null, { up:"Bottom up", down:"Top down" }, effortDirection());
  function updateDirection() {
    const vertical = switcherLayout("effort") === "vertical";
    direction.querySelector(".t3p-layout-caption").textContent = vertical ? "Effort direction" : "Raise effort";
    for (const input of direction.querySelectorAll("input")) {
      const label = input.parentElement;
      label.title = `Scroll ${input.value} to increase effort`;
      label.lastElementChild.textContent = vertical ? (input.value === "up" ? "Bottom up" : "Top down") : `Scroll ${input.value}`;
    }
  }
  updateDirection();
  return section;
}

function shortcuts(container, enabled, launchers, mod) {
  function add(title, rows) {
    const section = group(title);
    for (const [feature, name, keys] of rows) {
      if (feature && !enabled(feature)) continue;
      const row = node("div", "t3p-key-row");
      row.dataset.searchItem = "";
      row.append(node("span", "", name), keycap(keys));
      section.append(row);
    }
    if (section.childElementCount > 1) container.append(section);
  }
  const image = "image-annotate";
  const board = "project-board";
  const models = "model-switcher";
  const effort = "effort-shortcuts";
  const project = "project-switcher";
  add("Chat", [
    ["compact-button", "Compact in Thread Details", "Shift+C"],
    ["plan-mode", "Implement a ready plan with an empty draft", "Enter"],
    [image, "Annotate a preview or capture a video frame", "Shift+A"],
    [image, "Paste a screenshot in Tools", mod+"+V"],
    [board, "Toggle Notes", "Ctrl+`"],
  ]);
  add("Models & effort", [
    [models, "Hold for favorite models · " + layouts[switcherLayout("models")], "Ctrl+" + altKey()],
    [models, "Choose a favorite model", "Ctrl+" + altKey() + "+1–9"],
    [effort, "Hold for effort levels · " + layouts[switcherLayout("effort")], altKey()],
    [effort, "Increase effort", altKey() + (effortDirection() === "up" ? "+↑ / scroll up" : "+↓ / scroll down")],
    [effort, "Response speed while open", "← →"],
    [effort, "Choose an effort level", `${altKey()}+${EFFORT_KEY_RANGE}`],
    ["arrange-favorites", "Select in ordered favorites", mod+"+1–9"],
    ["arrange-favorites", "Select from the focused list", "1–9"],
  ]);
  if ([models,effort,project].some(enabled)) add("While holding a switcher", [
    ["", "Preview the next or previous choice", "Arrows / scroll"],
    ...([models,project].some(enabled) ? [["", "Browse a long list", "Page Up / Down"]] : []),
    ...([[models,"models"],[effort,"effort"],[project,"projects"]].some(([id,kind]) => enabled(id) && switcherLayout(kind) === "wheel")
      ? [["", "Cancel a wheel selection", "Return to center"]] : []),
    ["", "Apply a highlighted choice", "Release / Enter"],
    ["", "Cancel without switching", "Esc"],
  ]);
  add("Projects & notes", [
    [project, "Hold for projects · " + layouts[switcherLayout("projects")], "Ctrl+Shift"],
    [project, "New thread in a pinned project", "Ctrl+Shift+1–9"],
    [project, "New thread without a project", "Ctrl+Shift+N"],
    ["sidebar-project-order", "Move a focused project grip", "↑ ↓"],
    [board, "Resize the focused Notes handle", "↑ ↓ / Home / End"],
    [board, "Set the default Notes tab", "Shift+F10"],
    [board, "Close Notes when focused", "Esc"],
    ["image-gallery", "Return to the gallery or close it", "Esc"],
  ]);
  add("Image editor", [
    ["Pan", "H"], ["Temporarily pan", "Space"], ["Comment", "N"], ["Arrow", "A"], ["Box", "B"], ["Pen", "P"],
    ["Pick a color from the image", "I"], ["Cycle tools", "Ctrl+Alt+← →"],
    ["Zoom at the pointer", mod+"+scroll"], ["Zoom in or out", mod+"+plus / minus"], ["Fit image", mod+"+0"],
    ["Finish a comment", "Enter"], ["Add a line", "Shift+Enter"], ["Delete selected mark", "Del / Backspace"],
    ["Undo", mod+"+Z"], ["Redo", mod+"+Shift+Z / Ctrl+Y"], ["Add to draft", mod+"+Enter"], ["Close the active layer", "Esc"],
  ].map(([name,keys]) => [image,name,keys]));
  if (launchers.length) add("Quick launchers", [
    ...launchers.flatMap(launcher => {
      const shortcut = parseShortcut(launcher.shortcut);
      return shortcut ? [["quick-launcher",launcher.label,shortcut.label]] : [];
    }),
    ["quick-launcher","Filter the launcher","/"], ["quick-launcher","Select or expand a row","↑ ↓ / ← →"],
    ["quick-launcher","Launch a numbered action","1–9"], ["quick-launcher","Run or resume","Enter"],
  ]);
  add("Plus panel", [["","Focus search","/"],["","Move between tools","↑ ↓"],["","Run the first match","Enter"],["","Switch focused tab","← →"],["","Clear search or close","Esc"]]);
}

export function mountToolPanel({ panel, settings, trigger, dismiss, enabled, surface, paused }) {
  const mod = /Mac/.test(navigator.platform) ? "Cmd" : "Ctrl";
  const launchers = surface === "desktop" ? configuredLaunchers() : [];
  const tabs = node("div", "t3p-panel-tabs");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "Plus");
  const searchBox = node("div", "t3p-panel-search");
  const search = node("input");
  search.type = "search";
  search.autocomplete = "off";
  search.spellcheck = false;
  searchBox.append(svgIcon(["M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0","m15 15 6 6"]),search,keycap("/"));
  const tools = node("div");
  const keys = node("div");
  if (!paused) settings.prepend(switcherSettings());
  const panes = [tools, keys, settings];
  const names = ["Tools","Shortcuts","Settings"];
  const empty = node("p","t3p-panel-empty","No matches. Try a different search.");
  empty.setAttribute("role","status");
  empty.hidden = true;
  const scroll = node("div", "t3p-panel-scroll");
  scroll.append(...panes, empty);
  panel.append(tabs, searchBox, scroll);

  let active, inGallery = false;
  function showTools() {
    inGallery = false;
    tools.replaceChildren();
    const media = group("Images");
    const board = group("Workspace");
    const models = group("Models & shortcuts");
    tools.append(media, board, models);
    action(media, annotateIcon(), "Annotate screenshot", "Paste, drop or open an image", mod+"+V", () => {
      dismiss();
      pickScreenshot(trigger);
    }, enabled("image-annotate"));
    action(media, galleryIcon(), "Image gallery", "Browse images from project chats", null, async () => {
      const groups = await galleryOptions();
      if (!panel.isConnected || active !== 0 || !enabled("image-gallery")) return;
      if (!groups.length) return toast("Open a project to browse its images.");
      const choose = g => { dismiss(); trigger.focus({ preventScroll: true }); showGallery(g); };
      if (groups.length === 1) return choose(groups[0]);
      inGallery = true;
      tools.replaceChildren();
      const back = node("button","t3p-btn","← All tools");
      back.onclick = () => select(0,true);
      const choices = group("Choose a project");
      tools.append(back, choices);
      for (const g of groups) action(choices, galleryIcon(), g.displayName || g.title, "Open image gallery", null, () => choose(g));
      search.value = "";
      filter();
      search.focus();
    }, enabled("image-gallery"));
    const projects = enabled("project-board");
    const { launch, journal } = boardActions({ dismiss,trigger });
    action(board,svgIcon(["M5 3h14v18H5z","M9 8h6M9 12h6M9 16h4"]), "Notes", "Open the chat drawer", "Ctrl+`", () => {
      dismiss();
      if (!openProjectNotes()) toast("Open a chat to use Notes.");
    }, projects);
    action(board,svgIcon(["M3 4h18v16H3z","M9 4v16M15 4v16","m5 8 2 0m4 4h2m4-4h2"]), "Project board", "Manage Kanban tasks", null, launch, projects);
    action(board,svgIcon(["M4 5h16v16H4z","M8 3v4m8-4v4M4 10h16m-12 5h5"]), "Journal", "Review project entries and pins", null, journal, projects);
    action(models,svgIcon(["m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9Z"]), "Arrange favorites", "Set the order on your model wheel", null, () => {
      dismiss();
      trigger.focus({ preventScroll:true });
      return manageFavorites();
    }, enabled("arrange-favorites"));
    if (!paused) action(models,svgIcon(["M20 11a8 8 0 0 0-14-5L3 9m0-6v6h6","M4 13a8 8 0 0 0 14 5l3-3m0 6v-6h-6"]), "Sync shortcut order", "Share favorite and pinned-project order across devices", null, () => {
      select(2,true);
      search.value = "Sync shortcut order";
      filter();
    });
  }

  function filter() {
    const words = search.value.toLowerCase().trim().split(/\s+/);
    const matches = str => words.every(word => str.toLowerCase().includes(word));
    let visible = 0;
    const pane = panes[active];
    for (const section of pane.querySelectorAll(".t3p-panel-section, .t3p-menu-section, .t3p-web-ui-scale")) {
      const items = section.querySelectorAll("[data-search-item]");
      const title = section.querySelector(".t3p-menu-subheading")?.textContent ?? "";
      const all = !items.length && matches(section.textContent);
      let any = all;
      for (const item of items) {
        item.hidden = !matches(title+" "+item.textContent+" "+(item.dataset.searchTerms || ""));
        if (!item.hidden) any = true;
      }
      section.hidden = !any;
      if (any) visible++;
    }
    empty.hidden = visible > 0;
    searchBox.lastElementChild.hidden = !!search.value;
    scroll.scrollTop = 0;
  }

  function select(i, focus = false) {
    active = i;
    panel.dataset.tab = names[i].toLowerCase();
    if (i === 0) showTools();
    if (i === 1) { keys.replaceChildren(); shortcuts(keys, enabled, launchers, mod); }
    panes.forEach((pane,j) => {
      pane.hidden = i !== j;
      tabs.children[j].tabIndex = i === j ? 0 : -1;
      tabs.children[j].setAttribute("aria-selected", String(i === j));
    });
    search.value = "";
    search.placeholder = "Search " + panel.dataset.tab;
    search.setAttribute("aria-label", search.placeholder);
    filter();
    if (focus) search.focus({preventScroll:true});
  }

  names.forEach((name,i) => {
    const tab = node("button","",name);
    tab.id = "t3p-tab-"+i;
    tab.setAttribute("role","tab");
    tab.setAttribute("aria-controls","t3p-pane-"+i);
    tab.addEventListener("click", () => select(i));
    tabs.append(tab);
    panes[i].id = "t3p-pane-"+i;
    panes[i].setAttribute("role","tabpanel");
    panes[i].setAttribute("aria-labelledby",tab.id);
  });
  tabs.addEventListener("keydown", e => {
    if (!["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) return;
    e.preventDefault();
    select(e.key === "Home" ? 0 : e.key === "End" ? 2 : (active + (e.key === "ArrowLeft" ? 2 : 1)) % 3);
    tabs.children[active].focus();
  });
  search.addEventListener("input", filter);
  panel.addEventListener("paste", e => {
    if (active !== 0 || inGallery || !enabled("image-annotate")) return;
    const file = [...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith("image/"));
    if (!file) return;
    e.preventDefault();
    e.stopPropagation();
    dismiss();
    pickScreenshot(trigger,file);
  });
  panel.addEventListener("keydown", e => {
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    trapTab(e,panel);
    if (e.key === "/" && e.target !== search && !e.target.matches("input,textarea")) {
      e.preventDefault();
      search.focus();
    } else if (e.target === search && (e.key === "ArrowDown" || e.key === "Enter")) {
      const selector = active === 0 ? ".t3p-tool:enabled" : "button:enabled, input:enabled, select:enabled";
      const first = [...panes[active].querySelectorAll(selector)].find(control => control.getClientRects().length);
      e.preventDefault();
      e.stopPropagation();
      if (!first || (e.key === "Enter" && e.repeat)) return;
      if (e.key === "Enter" && active === 0) first.click();
      else first.focus();
    } else if (active === 0 && e.target.matches(".t3p-tool") && ["ArrowUp","ArrowDown"].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      const items = [...tools.querySelectorAll(".t3p-tool:enabled")].filter(item => item.getClientRects().length);
      const next = items.indexOf(e.target) + (e.key === "ArrowUp" ? -1 : 1);
      (items[next] ?? search).focus();
    }
  });
  select(paused ? 2 : 0);
  return {
    search,
    back() {
      if (search.value) { search.value = ""; filter(); search.focus(); return true; }
      if (active === 0 && inGallery) { select(0,true); return true; }
      return false;
    },
  };
}
