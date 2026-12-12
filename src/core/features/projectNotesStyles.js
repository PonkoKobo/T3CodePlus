export const projectNotesCSS = `
.t3p-notes {
  --notes-accent: light-dark(#087359, #6de2bb);
  --notes-line: var(--border, #8885);
  flex: 0 0 auto; min-width: 0; align-self: flex-start;
  width: var(--t3p-notes-width, calc(100% - 32px));
  margin: 0 auto 16px; color: var(--foreground, CanvasText);
  position: relative; min-height: 44px;
  z-index: 25;
  font: 13px/1.4 var(--font-sans, system-ui, sans-serif);
}
.t3p-notes-surface {
  box-sizing: border-box; display: flex; flex-direction: column;
  background: var(--card, var(--background, Canvas));
  border: 1px solid var(--border, #8885); border-radius: 12px;
  font: 13px/1.4 var(--font-sans, system-ui, sans-serif);
}
.t3p-notes-aligned { margin-left: var(--t3p-notes-left); }
/* Keep the bar's space reserved while letting the drawer grow upward. */
/* Leave space for wrapped tabs and actions in a narrow new-thread column. */
.t3p-notes-docked.t3p-notes-open.t3p-notes-narrow { min-height: clamp(44px, 620px - 55dvh, 212px); }
.t3p-notes-docked .t3p-notes-surface { position: absolute; bottom: 0; inset-inline: 0; }
.t3p-notes-open .t3p-notes-surface {
  height: var(--t3p-notes-height, clamp(300px, 43dvh, 450px));
  max-height: min(68dvh, 760px, max(144px, 100dvh - 250px),
                  max(144px, calc(var(--t3p-notes-available-height, 100dvh) - var(--t3p-notes-launcher-gap, 0px))));
}
.t3p-notes [hidden] { display: none; }
.t3p-notes button { -webkit-app-region: no-drag; }
.t3p-notes :focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: -2px; }
.t3p-notes-resize {
  display: grid; place-items: center; flex: 0 0 14px;
  cursor: ns-resize; touch-action: none; user-select: none; -webkit-app-region: no-drag;
  border-radius: 11px;
}
.t3p-notes-resize::before {
  content: ""; width: 44px; height: 3px; border-radius: 2px;
  background: var(--muted-foreground, #888); opacity: .7;
}
.t3p-notes-resize:is(:hover, :active, :focus-visible)::before { opacity: 1; }
.t3p-notes-header {
  position: relative; display: flex; align-items: center; gap: 10px;
  min-height: 40px; flex: none; flex-wrap: wrap; padding: 4px 12px; border-radius: 11px;
}
.t3p-notes-identity { display: flex; align-items: center; gap: 8px; min-width: 0; }
.t3p-notes-back {
  min-height: 30px; padding-inline: 6px; border: 0; border-radius: 7px;
  background: transparent; color: inherit; font: inherit; cursor: pointer;
}
.t3p-notes-toggle {
  display: flex; align-items: center; justify-content: flex-end; gap: 8px; min-height: 30px;
  margin-inline-start: auto; padding-inline: 8px; border-radius: 7px; border: 0;
  background: transparent; color: inherit; text-align: start; cursor: pointer;
}
.t3p-notes:not(.t3p-notes-open) .t3p-notes-toggle {
  position: absolute; inset: 0; width: 100%; padding-inline: 12px; border-radius: inherit;
}
:where([data-chat-column]:has(> .t3p-notes-thread)) { position: relative; }
.t3p-notes-thread {
  --t3p-notes-launcher-size: 34px;
  position: absolute; inset-inline: 0; bottom: 0; width: auto; min-height: 0; margin: 0;
}
.t3p-notes-thread .t3p-notes-surface {
  position: absolute; inset-inline: clamp(8px, 1.5%, 20px);
  bottom: calc(var(--t3p-notes-thread-bottom, 8px) + var(--t3p-notes-launcher-gap, 0px));
  container-type: inline-size;
}
.t3p-notes-launcher {
  position: absolute; left: 8px; bottom: 8px; display: grid; place-items: center; padding: 0;
  width: var(--t3p-notes-launcher-size); height: var(--t3p-notes-launcher-size);
  border: 1px solid var(--border, #8885); border-radius: 12px;
  background: var(--card, var(--background, Canvas)); color: inherit; cursor: pointer;
}
.t3p-notes-launcher-stacked { --t3p-notes-launcher-gap: calc(var(--t3p-notes-launcher-size) + 8px); }
.t3p-notes-launcher-stacked .t3p-notes-launcher { bottom: var(--t3p-notes-thread-bottom, 8px); }
.t3p-notes-launcher[aria-expanded="true"] svg:first-child,
.t3p-notes-launcher[aria-expanded="false"] svg:last-child { display: none; }
:is(.t3p-notes-toggle, .t3p-notes-back):hover {
  background: color-mix(in oklab, var(--foreground, #888) 5%, transparent);
}
.t3p-notes-launcher:hover { background: var(--accent, #8882); }
.t3p-notes-title { font-weight: 650; }
.t3p-notes .t3p-notes-identity > svg { color: var(--notes-accent); }
.t3p-notes-open .t3p-notes-scope { max-width: 115px; }
.t3p-notes-open .t3p-notes-header { padding-bottom: 8px; }
.t3p-notes-scope, .t3p-notes-date, .t3p-notes-shortcut {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  color: var(--muted-foreground, #888); font-size: 12px;
}
.t3p-notes-scope:empty { display: none; }
.t3p-notes-shortcut { font: inherit; font-size: 11px; border: 1px solid var(--border, #8885); border-radius: 4px; padding: 1px 4px; }
:is(.t3p-notes-header, .t3p-notes-launcher) svg { width: 15px; height: 15px; flex: none; color: var(--muted-foreground, #888); }
.t3p-notes-open .t3p-notes-toggle svg { transform: rotate(180deg); }
.t3p-notes-panel {
  flex: 1; min-height: 0; display: flex; flex-direction: column;
  overflow: auto; overscroll-behavior: contain;
  border-top: 1px solid var(--border, #8885);
}
.t3p-notes-tabs { display: flex; flex-wrap: wrap; max-width: 100%; min-width: 0; flex: none; gap: 3px; }
.t3p-notes-tab-slot { position: relative; }
.t3p-notes-tab-slot > .t3p-btn {
  height: 29px; border: 1px solid transparent; font-weight: 550; padding-inline: 9px;
  color: var(--muted-foreground, #888); border-radius: 7px; gap: 5px;
}
.t3p-notes-tab-slot > .t3p-btn[aria-pressed="true"] {
  color: var(--notes-accent); background: color-mix(in oklab, currentColor 10%, transparent);
  border-color: color-mix(in oklab, currentColor 19%, transparent);
}
.t3p-notes-header .t3p-notes-default-star { width: 12px; height: 12px; color: inherit; fill: currentColor; }
.t3p-notes-tab-menu {
  position: absolute; top: calc(100% + 4px); inset-inline-start: 0; z-index: 1;
  padding: 4px; border: 1px solid var(--border, #8885); border-radius: 8px;
  background: var(--popover, var(--card, Canvas)); box-shadow: 0 4px 16px #0004;
}
.t3p-notes-tab-menu .t3p-btn { width: 100%; height: 30px; border-color: transparent; }
.t3p-notes-body {
  flex: 1 0 auto; display: grid; grid-template-columns: minmax(105px, 0.25fr) minmax(0, 1fr);
  gap: 14px; padding: 14px 14px 0;
}
.t3p-notes-body.t3p-notes-single-entry { grid-template-columns: minmax(0, 1fr); }
.t3p-notes-single-entry .t3p-notes-detail { padding-inline-start: 0; border-inline-start: 0; }
.t3p-notes-entries { display: flex; flex-direction: column; gap: 3px; overflow-y: auto; contain: size; }
.t3p-notes-entry {
  display: flex; flex: none; align-items: center; justify-content: space-between; gap: 5px;
  padding: 7px 8px; border: 0; border-radius: 6px; background: none;
  color: var(--muted-foreground, #888); text-align: start; font: inherit; cursor: pointer;
}
.t3p-notes-entry:hover, .t3p-notes-entry[aria-current="true"] { background: var(--accent, #8882); color: inherit; }
.t3p-notes-entry svg { width: 12px; height: 12px; flex: none; }
.t3p-notes-detail {
  display: flex; flex-direction: column; min-width: 0;
  padding-inline-start: 12px; border-inline-start: 1px solid var(--border, #8885);
}
.t3p-notes-entry-heading { display: flex; align-items: baseline; gap: 10px; margin: 0 0 8px; }
.t3p-notes-entry-title { font-weight: 650; flex: none; }
.t3p-notes-editor {
  display: block; flex: 1 0 88px; min-height: 88px; width: 100%; box-sizing: border-box;
  padding: 10px 12px; resize: none; line-height: 1.55;
}
.t3p-notes-editor::placeholder { color: var(--muted-foreground, #888); }
.t3p-notes-preview {
  flex: 1 0 88px; min-height: 88px; padding: 10px 12px; overflow: auto;
  overscroll-behavior: contain; overflow-wrap: anywhere; line-height: 1.6;
  border: 1px solid var(--border, #8885); border-radius: 8px;
  background: var(--background, Canvas);
}
.t3p-notes-preview :is(p, ul, ol, pre, blockquote, table, hr) { margin: 0 0 .7em; }
.t3p-notes-preview :is(ul, ol) { padding-inline-start: 1.65em; }
.t3p-notes-preview ul { list-style: disc; }
.t3p-notes-preview ol { list-style: decimal; }
.t3p-notes-preview li + li { margin-top: .3em; }
.t3p-notes-preview li > :is(ul, ol) { margin-block: .3em 0; }
.t3p-notes-preview li:has(> input[type="checkbox"], > p > input[type="checkbox"]) { list-style: none; }
.t3p-notes-preview input[type="checkbox"] { margin-inline: -1.3em .35em; }
.t3p-notes-preview :is(h1, h2, h3, h4, h5, h6) { margin: .9em 0 .35em; font-weight: 650; }
.t3p-notes-preview h1 { font-size: 1.35em; }
.t3p-notes-preview h2 { font-size: 1.2em; }
.t3p-notes-preview :is(a, [data-t3p-note-file]) {
  color: var(--primary, #3498db); text-decoration: underline; text-underline-offset: .16em;
}
.t3p-notes-preview [data-t3p-note-file] {
  padding: 0; border: 0; background: none; font: inherit; text-align: start; cursor: pointer;
  display: inline; overflow-wrap: anywhere; max-width: 100%;
}
.t3p-notes-preview :is(pre, code) { border-radius: 4px; background: var(--muted, #8882); }
.t3p-notes-preview code { padding: .1em .25em; font-size: .95em; }
.t3p-notes-preview pre { padding: .55em .75em; overflow: auto; }
.t3p-notes-preview pre > code { padding: 0; background: none; }
.t3p-notes-preview blockquote { border-inline-start: 2px solid var(--border, #8885); padding-inline-start: .8em; }
.t3p-notes-preview :is(th, td) { border: 1px solid var(--border, #8885); padding: .25em .5em; }
.t3p-notes-preview > :first-child { margin-top: 0; }
.t3p-notes-preview > :last-child { margin-bottom: 0; }
.t3p-notes-plain { white-space: pre-wrap; }
.t3p-notes-footer, .t3p-notes-feedback, .t3p-notes-actions {
  display: flex; flex-wrap: wrap; align-items: center; min-width: 0; gap: 6px;
}
.t3p-notes-footer { flex: none; gap: 8px; padding: 10px 14px 12px; }
.t3p-notes-feedback { gap: 8px; }
.t3p-notes-actions { margin-inline-start: auto; }
.t3p-notes-empty, .t3p-notes-status { margin: 0; color: var(--muted-foreground, #888); font-size: 12px; overflow-wrap: anywhere; }
.t3p-notes-empty { grid-column: 1 / -1; }
.t3p-notes-status:empty, .t3p-notes-feedback:not(:has(.t3p-notes-status:not(:empty), button:not([hidden]))) { display: none; }
.t3p-notes-footer .t3p-btn { padding-inline: 9px; height: 29px; font-weight: 550; border-radius: 7px; }
.t3p-notes-footer .t3p-btn svg { width: 14px; height: 14px; }
.t3p-notes-feedback .t3p-btn, .t3p-notes-actions .t3p-btn:first-child {
  border-color: transparent; color: var(--muted-foreground, #888);
}
.t3p-notes-feedback .t3p-btn { padding-inline: 6px; font-size: 11.5px; }
.t3p-notes-actions .t3p-btn[aria-pressed=true] { color: light-dark(#825300,#ffd077); }
.t3p-notes-actions .t3p-btn[aria-pressed=true] svg { fill: currentColor; }
.t3p-notes-actions .t3p-notes-task {
  color: var(--notes-accent); border-color: color-mix(in oklab, currentColor 22%, transparent);
  background: color-mix(in oklab, currentColor 9%, transparent);
}
.t3p-notes-actions .t3p-notes-task:not(:disabled):hover { background: color-mix(in oklab, currentColor 18%, transparent); }
.t3p-notes-body:has(.t3p-notes-empty:not([hidden])) { padding-bottom: 14px; }
.t3p-notes-summary { display: flex; flex: 1 0 auto; flex-direction: column; padding: 14px 14px 0; }
.t3p-notes-pinned {
  display: grid; flex: 1 0 auto; grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start; gap: 8px; padding: 14px 14px 0;
}
.t3p-notes-pinned-entry {
  display: grid; gap: 3px; width: 100%; padding: 9px 10px; text-align: start;
  align-content: start; border: 1px solid var(--border, #8885); border-radius: 6px;
  overflow-wrap: anywhere; cursor: pointer;
}
.t3p-notes-pinned-entry:hover { background: var(--accent, #8882); }
.t3p-notes-pinned-entry span {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden;
  color: var(--muted-foreground, #888); white-space: pre-wrap;
}
@container (max-width: 710px) {
  .t3p-notes-open .t3p-notes-scope { display: none; }
  .t3p-notes-open .t3p-notes-toggle { padding-inline: 4px; }
  .t3p-notes-open .t3p-notes-tab-slot > .t3p-btn { padding-inline: 6px; }
}
@container (max-width: 590px) {
  .t3p-notes-tabs { order: 2; flex-basis: 100%; }
  .t3p-notes-open .t3p-notes-scope { display: block; }
  .t3p-notes-open .t3p-notes-header { gap: 5px 10px; padding-top: 0; }
  .t3p-notes-feedback { flex: 1 1 auto; }
  .t3p-notes-actions .t3p-btn:is(:first-child, [aria-pressed]) > span { display: none; }
}
@container (max-width: 560px) {
  .t3p-notes-open :is(.t3p-notes-scope, .t3p-notes-shortcut) { display: none; }
  .t3p-notes-header { gap: 6px; }
  .t3p-notes-tab-slot > .t3p-btn { padding-inline: 6px; }
  .t3p-notes-feedback { gap: 4px; }
  .t3p-notes-footer { padding: 8px 10px; }

  .t3p-notes-body { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); gap: 7px; }
  .t3p-notes-body > :is(.t3p-notes-detail, .t3p-notes-empty) { grid-row: 2; }
  .t3p-notes-entries { flex-direction: row; overflow: auto; contain: none; }
  .t3p-notes-detail { padding: 0; margin: 0; border: 0; }
  .t3p-notes-pinned { grid-template-columns: minmax(0, 1fr); }
}
.t3p-notes { container-type: inline-size; }
@container (max-width: 420px) {
  .t3p-notes-open .t3p-notes-scope { display: block; }
  .t3p-notes-tabs { gap: 1px; }
  .t3p-notes-footer { gap: 4px; }
  .t3p-notes-footer .t3p-btn { padding-inline: 7px; }
  .t3p-notes-feedback .t3p-btn { padding-inline: 4px; height: 24px; }
  .t3p-notes-open .t3p-notes-tab-slot > .t3p-btn { font-size: 11px; padding-inline: 4px; }
  .t3p-notes-summary, .t3p-notes-body { padding: 9px 10px 0; }
  .t3p-notes-actions .t3p-btn:not(.t3p-notes-task) > span { display: none; }
}
@container (max-width: 340px) {
  .t3p-notes-header { padding-inline: 7px; }
  .t3p-notes-open .t3p-notes-tab-slot > .t3p-btn { padding-inline: 2px; gap: 3px; }
}
.t3p-project-board:has(.t3p-notes) { height: fit-content; max-height: calc(100dvh - 32px); }
dialog .t3p-notes { width: 100%; margin: 0; }
dialog .t3p-notes-surface { border: 0; }
dialog:has(.t3p-notes) .t3p-board-heading { min-width: max-content; }
dialog:has(.t3p-notes) > div { min-height: 0; overflow-y: auto; }
@media (pointer: coarse) {
  .t3p-notes-thread { --t3p-notes-launcher-size: 44px; }
  .t3p-notes-docked.t3p-notes-open.t3p-notes-narrow { min-height: min(35dvh, 300px); }
  .t3p-notes-resize { flex-basis: 24px; }
  .t3p-notes :is(.t3p-btn, .t3p-notes-toggle, .t3p-notes-back, .t3p-notes-entry, .t3p-notes-pinned-entry) { min-height: 44px; }
  .t3p-notes-editor { font-size: 16px; }
  @container (max-width: 420px) {
    /* Stack save status and sync beside the actions, leaving room to read the note. */
    .t3p-notes-feedback { flex: 1 1 72px; gap: 0 4px; }
    .t3p-notes-feedback .t3p-btn { padding-inline: 0; }
    .t3p-notes-actions { gap: 4px; }
    .t3p-notes-actions .t3p-btn { min-width: 34px; }
    .t3p-notes-footer { padding: 4px 9px; }
  }
  @container (max-width: 340px) {
    .t3p-notes-actions .t3p-notes-task { padding-inline: 5px; gap: 4px; }
    .t3p-notes-feedback .t3p-notes-status { font-size: 11.5px; }
    .t3p-notes-header .t3p-notes-default-star {
      position: absolute; width: 9px; height: 9px; inset-inline-start: calc(50% - 4.5px); top: 3px;
    }
  }
}
`;
