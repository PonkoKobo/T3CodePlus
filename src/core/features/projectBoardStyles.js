export const projectBoardCSS = `
.t3p-board-menu-action { margin: 2px 0 5px 26px; justify-self: start; }
.t3p-project-board {
  --board-mint: light-dark(#087459, #6de2bb);
  --board-accent: color-mix(in oklab, var(--foreground, CanvasText) 5%, transparent);
  --board-line: var(--border, #8885);
  box-sizing: border-box; width: min(1000px, calc(100vw - 32px)); max-width: none;
  height: min(580px, calc(100dvh - 32px)); max-height: none; margin: auto; padding: 0;
  border: 1px solid var(--board-line); border-radius: 16px; overflow: hidden;
  color: var(--foreground, CanvasText); background: var(--popover, var(--background, Canvas));
  box-shadow: 0 22px 80px #0006; font: 13px/1.45 var(--font-sans, system-ui, sans-serif);
}
.t3p-project-board[open] { display: flex; flex-direction: column; }
.t3p-project-board::backdrop { background: rgb(0 0 0 / 52%); }
.t3p-project-board * { box-sizing: border-box; }
.t3p-project-board [hidden] { display: none; }
.t3p-project-board svg { width: 16px; height: 16px; flex: none; }
.t3p-project-board :is(h2, h3, h4, p) { margin: 0; }
.t3p-board-header, .t3p-board-toolbar, .t3p-board-tally, .t3p-board-form-actions {
  display: flex; align-items: center; gap: 10px; flex: none;
}
.t3p-board-header { border-bottom: 1px solid var(--board-line); padding: 14px 18px; }
.t3p-board-header > svg { width: 23px; height: 23px; color: var(--board-mint); stroke-width: 1.8; }
.t3p-board-heading { min-width: 0; flex: 1; }
.t3p-board-heading h2 { font-size: 17px; font-weight: 650; letter-spacing: -.02em; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.t3p-board-kind, .t3p-board-muted, .t3p-board-count { color: var(--muted-foreground, #888); }
.t3p-board-kind { display: block; font-size: 11px; font-weight: 500; line-height: 1.3; }
.t3p-board-header > .t3p-btn, .t3p-board-form-actions > .t3p-btn {
  justify-content: center; font-weight: 550; height: 32px; border-radius: 8px; padding-inline: 12px;
}
.t3p-board-icon {
  display: inline-grid; place-items: center; flex: none; margin: 0; width: 28px; height: 28px;
  padding: 0; border: 0; border-radius: 7px; color: var(--muted-foreground, #888); background: transparent; cursor: pointer;
}
.t3p-board-icon:hover { color: inherit; background: var(--board-accent); }
.t3p-board-header > .t3p-board-icon { width: 32px; height: 32px; }
.t3p-board-header > .t3p-board-icon svg { width: 18px; height: 18px; }
.t3p-board-toolbar { flex-wrap: wrap; padding: 13px 18px; }
.t3p-board-toolbar .t3p-board-checkouts { width: auto; max-width: min(100%, 35ch); text-overflow: ellipsis; }
.t3p-board-filter { position: relative; width: min(240px, 100%); }
.t3p-board-filter > svg { position: absolute; inset: 50% auto auto 10px; transform: translateY(-50%); color: var(--muted-foreground,#888); pointer-events: none; }
.t3p-board-filter input.t3p-board-input { padding-inline-start: 32px; }
.t3p-board-tally { margin-left: auto; font-variant-numeric: tabular-nums; }
.t3p-board-progress { display: block; height: 5px; width: 86px; border: 0; border-radius: 5px; background: var(--board-line); appearance: none; }
.t3p-board-progress::-webkit-progress-bar { border-radius: 5px; background: var(--board-line); }
.t3p-board-progress::-webkit-progress-value { border-radius: 5px; background: var(--board-mint); }
.t3p-board-progress::-moz-progress-bar { border-radius: 5px; background: var(--board-mint); }
.t3p-board-tasks { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 0 18px 14px; gap: 9px; }
.t3p-board-muted { font-size: 12px; }
.t3p-board-task-content { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.t3p-board-columns { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 12px; min-height: 100%; }
.t3p-board-column {
  --board-status-color: light-dark(#436687,#a9c2e5);
  display: flex; flex-direction: column; gap: 9px; min-width: 0; padding: 9px;
  border: 1px solid var(--board-line); border-radius: 12px;
  background: color-mix(in oklab, var(--board-status-color) 3%, var(--background, Canvas));
}
.t3p-board-column[data-status=doing] { --board-status-color: light-dark(#915500, #f8ba61); }
.t3p-board-column[data-status=done] { --board-status-color: var(--board-mint); }
.t3p-board-column.t3p-board-drop {
  border-color: var(--board-status-color);
  background: color-mix(in oklab, var(--board-status-color) 10%, transparent);
}
.t3p-board-column h4 {
  display: flex; align-items: center; gap: 7px; padding: 0 0 0 3px; font-size: 13px; font-weight: 620;
}
.t3p-board-column h4 > svg { color: var(--board-status-color); }
.t3p-board-column h4 > button { margin-inline-start: auto; }
.t3p-board-count {
  min-width: 20px; padding: 1px 5px; text-align: center; border-radius: 6px;
  font: 550 11px/17px var(--font-sans, system-ui, sans-serif); font-variant-numeric: tabular-nums; background: var(--board-accent);
}
.t3p-board-empty {
  display: flex; justify-content: center; align-items: center; gap: 6px; font-weight: 500; font-size: 12px;
  border: 1px dashed var(--board-line); border-radius: 9px; background: transparent;
  color: var(--muted-foreground, #888); padding: 15px 8px;
}
button.t3p-board-empty { cursor: pointer; }
button.t3p-board-empty:hover { background: var(--board-accent); color: inherit; }
.t3p-board-card {
  position: relative; border: 1px solid var(--board-line); border-radius: 10px;
  background: var(--card, Canvas); box-shadow: 0 1px 3px #00000009;
}
.t3p-board-card:is(:hover,:focus-within) { border-color: color-mix(in oklab, var(--board-status-color) 52%, transparent); }
.t3p-board-card[data-dragging] { opacity: .46; }
.t3p-board-card-title {
  display: grid; width: 100%; grid-template-columns: minmax(0,1fr); gap: 6px; font: inherit;
  background: transparent; color: inherit; cursor: pointer; text-align: start; padding: 12px;
  border: 0; border-radius: 9px; overflow-wrap: anywhere;
}
.t3p-board-card-title strong { font-size: 13.5px; font-weight: 620; padding-right: 26px; }
.t3p-board-card-notes, .t3p-board-card-path { font-size: 12px; color: var(--muted-foreground, #888); }
.t3p-board-card-notes { white-space: pre-wrap; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-height: 1.5; }
.t3p-board-card-path { min-width: 0; display: flex; align-items: center; gap: 5px; padding-top: 3px; font-size: 11px; }
.t3p-board-card-path svg { width: 13px; height: 13px; color: var(--board-status-color); }
.t3p-board-card-path span { text-overflow: ellipsis; overflow: hidden; white-space: nowrap; }
.t3p-board-move { position: absolute; right: 5px; top: 6px; width: 30px; height: 29px; border-radius: 6px; display: grid; place-items: center; color: var(--muted-foreground, #888); }
.t3p-board-move:hover, .t3p-board-move:focus-within { color: inherit; background: var(--board-accent); }
.t3p-board-move:has(:focus-visible) { outline: 2px solid var(--ring, #6b8cff); }
.t3p-board-input {
  min-width: 0; width: 100%; padding: 7px 10px; border: 1px solid var(--border, #8886);
  border-radius: 8px; color: inherit; background: var(--background, Canvas); font: inherit;
}
.t3p-board-move select.t3p-board-input { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; padding: 0; cursor: pointer; }
.t3p-project-board[data-editing] { width: min(540px, calc(100vw - 32px)); height: fit-content; max-height: calc(100dvh - 28px); }
.t3p-project-board[data-editing] .t3p-board-tasks { flex: 0 1 auto; padding: 0; }
.t3p-project-board[data-editing] .t3p-board-tasks > p { padding: 0 20px 15px; }
.t3p-project-board[data-editing] .t3p-board-task-content { flex: 0 1 auto; }
.t3p-board-form { display: grid; gap: 14px; padding: 17px 20px 20px; }
.t3p-board-form h4 { font-size: 16px; font-weight: 630; }
.t3p-board-pair { display: grid; grid-template-columns: minmax(0, 1fr) 138px; gap: 10px; }
.t3p-board-form label { display: grid; min-width: 0; gap: 6px; font-size: 12px; font-weight: 550; }
.t3p-board-form .t3p-board-input { font: 400 13px/1.5 var(--font-sans, system-ui, sans-serif); }
.t3p-board-form textarea { resize: vertical; min-height: 72px; }
.t3p-board-form-actions { justify-content: flex-end; gap: 8px; padding-top: 5px; flex-wrap: wrap; }
.t3p-board-form-actions .t3p-board-danger { color: light-dark(#a12130, #fc9099); margin-right: auto; border-color: transparent; }
.t3p-project-board .t3p-board-primary {
  color: var(--primary-foreground, white); background: var(--primary, #2861c9); border-color: transparent;
}
.t3p-project-board .t3p-board-primary:hover:not(:disabled) { background: var(--primary, #2861c9); filter: brightness(1.09); }
.t3p-project-board :focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: -2px; }
.t3p-project-board [role=status]:empty { display: none; }
@media (max-width: 740px) {
  .t3p-board-toolbar { padding: 10px 12px; gap: 8px; }
  .t3p-board-tasks { padding: 0 12px 12px; }
  .t3p-board-header { padding: 11px 12px; gap: 7px; }
  .t3p-board-progress { width: 52px; }
  .t3p-board-columns { gap: 8px; }
}
@media (max-width: 620px) {
  .t3p-project-board:not([data-editing]) { height: calc(100dvh - 32px); }
  .t3p-board-columns { grid-template-columns: minmax(0, 1fr); min-height: 0; }
  .t3p-board-toolbar .t3p-board-checkouts { width: 100%; }
  .t3p-board-filter { flex: 1; min-width: 110px; }
  .t3p-board-progress { display: none; }
  .t3p-board-form { padding: 14px; }
}
@media (max-width: 450px) {
  .t3p-board-header > svg { display: none; }
  .t3p-board-pair { grid-template-columns: minmax(0,1fr); }
  .t3p-board-form-actions > .t3p-btn { padding-inline: 8px; }
}
@media (pointer: coarse) {
  .t3p-project-board .t3p-btn, .t3p-project-board .t3p-board-icon, .t3p-project-board select { min-height: 44px; }
  .t3p-board-move { width: 44px; height: 44px; top: 2px; right: 2px; }
  .t3p-board-card-title strong { padding-right: 32px; }
  .t3p-project-board .t3p-board-input { font-size: 16px; }
}
`;
