import { annotationCSS } from "./annotate/styles.js";
import { toolPanelCSS } from "./toolPanelStyles.js";
import { switcherWheelCSS } from "./features/switcherWheelStyles.js";
import { projectBoardCSS } from "./features/projectBoardStyles.js";
import { projectNotesCSS } from "./features/projectNotesStyles.js";

// Colors come from upstream theme variables so light, dark, and custom themes all apply.
export const CSS = `
html[style*="--t3p-web-font-size:"] {
  font-size: var(--t3p-web-font-size) !important;
  --spacing: var(--t3p-web-control-spacing);
}
html[style*="--t3p-web-font-size:"] :is([data-chat-header] nav, [data-chat-composer-form] button) {
  --text-xs: calc(3 * var(--t3p-web-control-spacing));
  --text-sm: calc(3.5 * var(--t3p-web-control-spacing));
}
.t3p-loaded {
  display: inline-flex; flex: none; align-items: center; gap: 5px; margin-inline-end: 4px;
  padding: 2px 7px; border: 1px solid var(--border, rgb(128 128 128 / 25%)); border-radius: 999px;
  color: var(--muted-foreground, #999); font: 11px/16px var(--font-sans, system-ui, sans-serif);
  white-space: nowrap; pointer-events: auto; -webkit-app-region: no-drag;
}
button.t3p-loaded { background: transparent; cursor: pointer; }
button[data-t3p-status-fallback] { position: fixed; top: 8px; right: 8px; z-index: 2147483001; background: var(--background, Canvas); }
button.t3p-loaded:hover, button.t3p-loaded[aria-expanded="true"] {
  color: var(--foreground, inherit); background: color-mix(in oklab, var(--foreground, #888) 8%, transparent);
}
button.t3p-loaded:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: 1px; }
.t3p-loaded svg { width: 12px; height: 12px; flex: none; color: light-dark(#16834b, #4ade80); }
[data-t3p-plan-mode], [data-t3p-implement-plan] {
  display: inline-flex; align-items: center; gap: 2px; flex: none; margin-inline-end: 4px;
  box-sizing: border-box; padding: 2px; border-radius: 9px; -webkit-app-region: no-drag;
  border: 1px solid var(--border, #8884);
  background: color-mix(in oklab, var(--foreground, #888) 4%, transparent);
  color: var(--muted-foreground, inherit);
}
[data-t3p-plan-mode] button, [data-t3p-implement-plan] {
  display: inline-flex; justify-content: center; align-items: center; gap: 5px; height: 24px; padding: 0 8px;
  font: 550 12px/1 var(--font-sans, system-ui, sans-serif); white-space: nowrap; cursor: pointer;
}
[data-t3p-plan-mode] button {
  --mode-ink: light-dark(#0c7156, #6ce4bb);
  border: 0; background: transparent; border-radius: 6px; color: inherit;
}
[data-t3p-plan-mode] button[data-mode="plan"] { --mode-ink: light-dark(#895000, #ffcd77); }
[data-t3p-plan-mode] svg, [data-t3p-implement-plan] svg { height: 14px; width: 14px; flex: none; }
[data-t3p-plan-mode] button:not(:disabled):hover { color: var(--foreground, inherit); background: var(--accent, #8882); }
[data-t3p-plan-mode] button[aria-pressed=true] {
  color: var(--mode-ink); font-weight: 650;
  background: color-mix(in oklab, currentColor 13%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in oklab, currentColor 21%, transparent);
}
[data-t3p-plan-mode] button[aria-pressed=true]:not(:disabled):hover {
  color: var(--mode-ink); background: color-mix(in oklab, currentColor 18%, transparent);
}
[data-t3p-plan-mode] button:focus-visible, [data-t3p-implement-plan]:focus-visible {
  outline: 2px solid var(--ring, #6b8cff); outline-offset: 1px;
}
[data-t3p-plan-mode] button:disabled { opacity: .62; cursor: default; }
[data-t3p-plan-mode][data-condensed] button { padding-inline: 6px; }
[data-t3p-plan-mode][data-condensed] span,
[data-t3p-implement-plan]:has(+ [data-narrow]) span,
[data-t3p-implement-plan]:has(+ [data-condensed]) kbd { display: none; }
[data-t3p-implement-plan] {
  height: 30px; padding: 0 9px; background: var(--primary, #2563eb); color: var(--primary-foreground, #fff);
}
[data-t3p-implement-plan] svg { width: 12px; fill: currentColor; }
[data-t3p-implement-plan] kbd { font: 14px/1 system-ui; opacity: .85; }
[data-t3p-implement-plan]:hover { opacity: .9; }
@media (pointer: coarse) {
  [data-t3p-plan-mode] button { height: 32px; min-width: 30px; }
  [data-t3p-implement-plan] { height: 38px; min-width: 36px; }
}
@media (pointer: coarse) and (max-width: 340px) {
  [data-t3p-plan-mode][data-condensed] { padding: 1px; margin-inline-end: 0; }
  [data-t3p-plan-mode][data-condensed] button { padding-inline: 5px; min-width: 24px; }
}
@media (forced-colors: active) {
  [data-t3p-plan-mode] button[aria-pressed=true] { outline: 2px solid Highlight; outline-offset: -2px; }
}
.t3p-menu {
  position: fixed; z-index: 2147483002; box-sizing: border-box; width: min(620px, calc(100vw - 16px));
  max-height: calc(100vh - 80px); overflow: auto;
  padding: 16px; border: 1px solid var(--border, rgb(128 128 128 / 25%)); border-radius: var(--radius, 10px);
  background: var(--popover, var(--background, #111)); color: var(--popover-foreground, var(--foreground, #eee));
  box-shadow: 0 10px 30px rgb(0 0 0 / 35%); font: 13px/1.35 var(--font-sans, system-ui, sans-serif);
  -webkit-app-region: no-drag;
}
.t3p-menu small { display: block; color: var(--muted-foreground, #999); font-size: 11px; }
.t3p-menu-heading { padding: 0 0 12px; font-size: 15px; font-weight: 600; border-bottom: 1px solid var(--border, rgb(128 128 128 / 25%)); }
.t3p-menu-heading small { font-weight: 400; margin-top: 2px; }
.t3p-web-ui-scale {
  display: grid; grid-template-columns: auto minmax(0, 1fr) 4ch auto;
  gap: 8px; align-items: center; padding: 6px 0;
  border-bottom: 1px solid var(--border, rgb(128 128 128 / 25%));
}
.t3p-web-ui-scale input { width: 100%; min-width: 0; height: 44px; margin: 0; accent-color: var(--primary, #4f6bff); }
.t3p-web-ui-scale span { text-align: end; font-variant-numeric: tabular-nums; }
.t3p-web-ui-scale .t3p-btn { min-height: 44px; }
.t3p-web-ui-scale :focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: 2px; }
.t3p-web-ui-presets { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 6px; padding-bottom: 2px; }
.t3p-web-ui-presets .t3p-btn[aria-pressed="true"] {
  background: color-mix(in oklab, var(--primary, #4f6bff) 18%, transparent);
  border-color: var(--primary, #4f6bff);
}
.t3p-menu-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px 20px; padding-top: 12px; }
.t3p-menu-column { display: grid; gap: 13px; align-content: start; }
.t3p-menu-row { display: flex; align-items: flex-start; gap: 8px; padding: 5px; border-radius: 6px; cursor: pointer; }
.t3p-menu-row:hover { background: color-mix(in oklab, var(--foreground, #888) 8%, transparent); }
.t3p-menu-row input { flex: none; margin: 2px 0 0; accent-color: var(--primary, #4f6bff); }
.t3p-menu-row small { margin-top: 3px; }
.t3p-menu-row small:empty { display: none; }
.t3p-menu-row kbd { padding: 1px 4px; border: 1px solid var(--border); border-radius: 4px; font: 10px var(--font-mono, monospace); white-space: nowrap; }
.t3p-menu-row:has(input:disabled) { cursor: default; opacity: 0.6; }
.t3p-menu-setting { cursor: default; align-items: center; }
.t3p-menu-setting, .t3p-menu-suboption { margin-inline-start: 21px; font-size: 12px; }
.t3p-menu-setting input[type="number"] {
  width: 56px; margin: 0 0 0 auto; padding: 2px 6px; border: 1px solid var(--border, rgb(128 128 128 / 25%));
  border-radius: 6px; background: transparent; color: inherit; font: inherit;
}
.t3p-menu-build { display: block; margin-top: 2px; font-weight: 400; }
.t3p-update-status:empty { display: none; }
.t3p-update-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.t3p-loaded[data-t3p-update-available]::after { content: ""; width: 6px; height: 6px; border-radius: 50%; background: #4ade80; }
[data-t3p-thread-hidden], li:has(> [data-t3p-native-disclosure]) { display: none !important; }
.t3p-menu-section + .t3p-menu-section { padding-top: 11px; border-top: 1px solid var(--border, rgb(128 128 128 / 25%)); }
[data-t3p-account-credits] p { margin: 0 0 3px; }
[data-t3p-credit-account] + [data-t3p-credit-account] { margin-top: 8px; }
[data-t3p-account-credits] .t3p-btn { margin-top: 6px; height: 24px; font-size: 11px; }
.t3p-menu-subheading { margin: 0 0 4px 5px; font-size: 11px; font-weight: 650; text-transform: uppercase; letter-spacing: 0.065em; color: var(--muted-foreground, #999); }
.t3p-ql-popover {
  inset: auto; margin: 0; width: min(380px, calc(100vw - 16px)); max-height: min(560px, calc(100vh - 80px));
  display: flex; flex-direction: column; gap: 8px; padding: 12px; overflow: hidden;
}
.t3p-ql-popover:focus { outline: none; }
.t3p-ql-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.t3p-ql-title { display: inline-flex; align-items: center; gap: 6px; min-width: 0; font-size: 13px; }
.t3p-ql-title strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t3p-ql-title kbd, .t3p-ql-main kbd {
  flex: none; min-width: 18px; padding: 1px 5px; text-align: center;
  border: 1px solid var(--border, rgb(128 128 128 / 25%)); border-radius: 4px;
  color: var(--muted-foreground, #999); font: 10px/14px var(--font-mono, monospace);
}
.t3p-ql-controls { display: inline-flex; align-items: center; gap: 5px; flex: none; }
.t3p-ql-controls .t3p-btn { height: 24px; padding-inline: 8px; font-size: 11px; }
.t3p-ql-search {
  width: 100%; height: 28px; padding: 0 9px; box-sizing: border-box;
  border: 1px solid var(--border, rgb(128 128 128 / 25%)); border-radius: calc(var(--radius, 10px) - 2px);
  background: var(--background, transparent); color: inherit; font: 12px/1 var(--font-sans, system-ui, sans-serif);
}
.t3p-ql-search:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: 1px; }
.t3p-ql-resume-slot:empty { display: none; }
.t3p-ql-resume {
  width: 100%; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 2px 8px; align-items: center;
  padding: 7px 9px; text-align: left; cursor: pointer; color: inherit; font: inherit;
  border: 1px solid color-mix(in oklab, var(--primary, #4f6bff) 35%, var(--border, rgb(128 128 128 / 25%)));
  border-radius: calc(var(--radius, 10px) - 2px);
  background: color-mix(in oklab, var(--primary, #4f6bff) 10%, transparent);
}
.t3p-ql-resume:hover { background: color-mix(in oklab, var(--primary, #4f6bff) 18%, transparent); }
.t3p-ql-resume:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: 1px; }
.t3p-ql-badge {
  grid-row: span 2; padding: 2px 6px; border-radius: 999px; font-size: 10px; font-weight: 600;
  color: var(--primary, #6b8cff); background: color-mix(in oklab, var(--primary, #4f6bff) 16%, transparent);
  white-space: nowrap;
}
.t3p-ql-resume strong, .t3p-ql-resume small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t3p-ql-list { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 3px; padding-inline-end: 2px; overscroll-behavior: contain; }
.t3p-ql-empty { margin: 14px 4px; text-align: center; color: var(--muted-foreground, #999); font-size: 12px; }
.t3p-ql-group { display: flex; flex-direction: column; gap: 2px; }
.t3p-ql-row { display: flex; align-items: stretch; gap: 3px; border-radius: 7px; }
.t3p-ql-row[data-selected="true"] > .t3p-ql-main {
  background: color-mix(in oklab, var(--primary, #4f6bff) 18%, transparent);
  border-color: color-mix(in oklab, var(--primary, #4f6bff) 45%, transparent);
}
.t3p-ql-main {
  flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 6px 8px;
  border: 1px solid transparent; border-radius: 7px; background: transparent; color: inherit;
  font: inherit; text-align: left; cursor: pointer;
}
.t3p-ql-main:hover { background: color-mix(in oklab, var(--foreground, #888) 8%, transparent); }
.t3p-ql-main:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: -1px; }
.t3p-ql-nokey { flex: none; width: 18px; }
.t3p-ql-text { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px; }
.t3p-ql-text strong { font-size: 12.5px; font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t3p-ql-text small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
.t3p-ql-expand {
  flex: none; width: 32px; min-height: 32px; border: 1px solid transparent; border-radius: 7px; background: transparent;
  color: var(--muted-foreground, #999); cursor: pointer; font-size: 12px; line-height: 1;
}
.t3p-ql-expand:hover { background: color-mix(in oklab, var(--foreground, #888) 8%, transparent); color: var(--foreground, inherit); }
.t3p-ql-expand:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: -1px; }
.t3p-ql-sublist {
  display: flex; flex-direction: column; gap: 2px; margin: 0 0 4px 26px; padding-inline-start: 8px;
  border-inline-start: 1px solid var(--border, rgb(128 128 128 / 25%));
}
.t3p-ql-action {
  min-height: 32px; display: flex; align-items: center; gap: 6px; width: 100%; padding: 4px 7px;
  border: 0; border-radius: 6px; background: transparent; color: inherit; font: 12px/1.3 var(--font-sans, system-ui, sans-serif);
  text-align: left; cursor: pointer;
}
.t3p-ql-action:hover:not(:disabled) { background: color-mix(in oklab, var(--foreground, #888) 8%, transparent); }
.t3p-ql-action[data-selected="true"] {
  background: color-mix(in oklab, var(--primary, #4f6bff) 18%, transparent);
  outline: 1px solid color-mix(in oklab, var(--primary, #4f6bff) 45%, transparent);
}
.t3p-ql-action:disabled { opacity: 0.5; cursor: default; }
.t3p-ql-action:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: -1px; }
.t3p-ql-action-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t3p-ql-tag {
  flex: none; padding: 1px 5px; border-radius: 4px; font-size: 10px;
  border: 1px solid var(--border, rgb(128 128 128 / 25%)); color: var(--muted-foreground, #999);
}
.t3p-ql-action small { flex: none; font-size: 10.5px; color: var(--muted-foreground, #999); font-variant-numeric: tabular-nums; }
.t3p-ql-footer { display: flex; align-items: center; justify-content: space-between; padding-top: 4px; border-top: 1px solid var(--border, rgb(128 128 128 / 25%)); }
.t3p-ql-footer small:empty { display: none; }
/* The split chat header normally reserves space for Thread Details alone. */
[data-chat-header] > [data-workspace-titlebar-controls]:has(> .t3p-loaded):has([data-thread-panel-toggle]):not(:has([data-right-panel-toggle])) {
  position: static; order: 1; flex: none;
}
[data-chat-header] > [data-workspace-titlebar-controls]:has(> .t3p-loaded):has([data-thread-panel-toggle]):not(:has([data-right-panel-toggle])) + div {
  padding-inline-end: 0; overflow: hidden;
}
@media (max-width: 520px) {
  /* Reserve space for the toolbar alongside the title on narrow chat headers. */
  [data-chat-header] > [data-workspace-titlebar-controls]:has(> .t3p-loaded) {
    position: static; order: 1; flex: none;
  }
  [data-chat-header] > [data-workspace-titlebar-controls]:has(> .t3p-loaded) + div {
    padding-inline-end: 0; overflow: hidden;
  }
  [data-chat-header] > [data-workspace-titlebar-controls]:has(> .t3p-loaded) + div > nav > ol {
    gap: 4px;
  }
  [data-chat-header] > [data-workspace-titlebar-controls]:has(> .t3p-loaded) + div > nav > ol:has(h2) > li:first-child:has([data-slot="project-monogram"]) {
    max-inline-size: clamp(20px, calc(100% - 112px), 90px);
  }
  [data-chat-header] > [data-workspace-titlebar-controls] > .t3p-loaded {
    justify-content: center; width: 34px; height: 34px; padding: 0; margin-inline-end: 0;
    border-color: transparent; border-radius: 8px;
  }
  [data-chat-header] > [data-workspace-titlebar-controls] > .t3p-loaded > span { display: none; }
  [data-chat-header] > [data-workspace-titlebar-controls] > .t3p-loaded > svg { width: 16px; height: 16px; }
  [data-effort-row][data-effort-level] { min-height: 40px; }
  .t3p-menu-grid { grid-template-columns: minmax(0, 1fr); }
  .t3p-menu-column + .t3p-menu-column { padding-top: 11px; border-top: 1px solid var(--border, rgb(128 128 128 / 25%)); }
}
@media (max-width: 375px) {
  [data-chat-header] > [data-workspace-titlebar-controls]:has(> .t3p-loaded) + div > nav > ol:has(h2) > li:first-child [data-slot="project-monogram"] + span {
    display: none;
  }
}
@media (max-width: 520px) and (hover: none) and (pointer: coarse) {
  .t3p-effort-key { display: none; }
}
.t3p-compact-row kbd,
.t3p-effort-key {
  flex: none; margin-inline-start: auto; padding: 0 4px; border: 1px solid var(--border, rgb(128 128 128 / 25%));
  border-radius: 4px; color: var(--muted-foreground, #999); font: 10px/15px var(--font-mono, monospace);
  white-space: nowrap;
}
/* While an effort shortcut drives the model picker, keep the picker invisible and unanimated. */
html[data-t3p-effort-silent] [data-slot="popover-positioner"]:has([data-model-picker-content]),
html[data-t3p-effort-silent] [data-slot="popover-positioner"]:has([data-model-picker-content]) *,
html[data-t3p-effort-silent] [data-slot="popover-backdrop"] {
  opacity: 0 !important; transition: none !important; animation: none !important; pointer-events: none !important;
}
/* While the project switcher reads the draft's project picker, keep that picker invisible. */
html[data-t3p-project-silent] [data-slot="combobox-positioner"]:has([data-slot="combobox-popup"]),
html[data-t3p-project-silent] [data-slot="combobox-positioner"]:has([data-slot="combobox-popup"]) * {
  opacity: 0 !important; transition: none !important; animation: none !important; pointer-events: none !important;
}
${toolPanelCSS}
${switcherWheelCSS}
/* Project, model and effort switchers */
.t3p-carousel {
  --switch-offset: clamp(12px, 11vh, 96px);
  position: fixed; left: 50%; bottom: var(--switch-offset); transform: translateX(-50%); z-index: 2147483001;
  max-width: min(920px, calc(100vw - 24px)); max-height: calc(100dvh - var(--switch-offset) - 12px);
  display: flex; flex-direction: column; gap: 9px; padding: 12px; box-sizing: border-box;
  border: 1px solid var(--border, rgb(128 128 128 / 25%)); border-radius: 15px;
  background: var(--popover, var(--background, #111)); color: var(--popover-foreground, var(--foreground, #eee));
  box-shadow: 0 12px 38px #0004, 0 2px 8px #0002; font: 13px/1.35 var(--font-sans, system-ui, sans-serif);
  user-select: none; -webkit-app-region: no-drag; overscroll-behavior: contain;
}
.t3p-carousel * { box-sizing: border-box; }
.t3p-switch-list { width: max-content; min-width: min(314px, calc(100vw - 24px)); max-width: min(1120px, calc(100vw - 24px)); }
.t3p-switch-list[data-layout=vertical] { width: 362px; }
.t3p-switch-heading, .t3p-switch-footer {
  display: flex; justify-content: space-between; align-items: center; gap: 8px; padding-inline: 3px;
}
.t3p-switch-heading strong {
  font-weight: 600; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
}
.t3p-switch-heading span { white-space: nowrap; }
.t3p-switch-heading span, .t3p-switch-footer, .t3p-carousel-item small { font-size: 12px; color: var(--muted-foreground, #999); }
.t3p-switch-heading span { font-variant-numeric: tabular-nums; }
.t3p-switch-footer { border-top: 1px solid var(--border, #8884); padding-top: 9px; flex-wrap: wrap; }
.t3p-carousel-list { display: flex; gap: 6px; overflow: auto; scrollbar-width: thin; min-height: 0; }
.t3p-carousel-list:empty { display: none; }
[data-layout=vertical] .t3p-carousel-list { flex-direction: column; gap: 2px; max-height: 414px; }
.t3p-carousel-item {
  flex: none; display: flex; gap: 10px; align-items: center; min-height: 42px;
  padding: 7px 9px; border: 1px solid transparent; border-radius: 9px; cursor: pointer;
}
.t3p-carousel-item[data-lab]::before { content: ""; width: 4px; flex: none; height: 26px; border-radius: 3px; background: var(--lab-shade); }
.t3p-switch-text { min-width: 0; flex: 1; }
.t3p-switch-text > span { font-size: 14px; font-weight: 500; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.t3p-switch-text > small { display: block; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
[data-layout=horizontal] .t3p-carousel-item { width: 176px; flex-shrink: 1; min-width: 145px; gap: 7px; border-color: var(--border, #8884); position: relative; }
[data-layout=horizontal] .t3p-carousel-item > small { font-size: 0; }
[data-layout=horizontal] .t3p-carousel-item[aria-current] > small::after { content: "✓"; font: 600 14px system-ui; color: var(--lab-edge); }
[data-layout=horizontal] .t3p-switch-text > span { font-size: 13px; }
.t3p-carousel-item[aria-disabled=true] { opacity: .5; cursor: default; }
.t3p-carousel-item[aria-disabled=false]:hover { background: color-mix(in srgb, var(--lab-shade) 10%, transparent); }
.t3p-carousel-item[aria-selected=true] {
  background: color-mix(in srgb, var(--lab-shade) 17%, transparent);
  border-color: color-mix(in srgb, var(--lab-edge) 64%, transparent);
}
.t3p-carousel-item[aria-selected=true] .t3p-switch-text > span { font-weight: 650; }
.t3p-carousel-item[aria-selected=true] > small { color: inherit; }
.t3p-carousel[data-t3p-effort-carousel] { width: 268px; }
.t3p-effort-title, .t3p-effort-footer {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-inline: 3px;
}
.t3p-effort-title { font-weight: 600; }
.t3p-effort-title span {
  font-size: 12px; color: var(--lab-edge); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; max-width: 42%;
}
.t3p-effort-list { min-height: 0; overflow-y: auto; scrollbar-width: thin; overscroll-behavior: contain; }
.t3p-effort-list:empty { display: none; }
.t3p-effort-scale { position: relative; padding-inline-start: 26px; }
.t3p-effort-meter {
  position: absolute; inset-block: 0; inset-inline-start: 4px; width: 12px; border-radius: 8px;
  background: color-mix(in srgb, currentColor 12%, transparent); pointer-events: none;
}
/* Flip the track, including its gradient and animated fill, without flipping the labels. */
[data-t3p-effort-carousel="down"] .t3p-effort-meter { transform: scaleY(-1); }
.t3p-effort-meter::before {
  content: ""; position: absolute; inset: 0; background: var(--t3p-effort-ink);
  clip-path: inset(calc(100% - var(--t3p-effort-fill)) 0 0 round 8px);
}
@media (prefers-reduced-motion: no-preference) {
  .t3p-effort-meter::before { transition: clip-path 150ms ease-out; }
}
.t3p-effort-level {
  position: relative; display: flex; gap: 8px; align-items: center; box-sizing: border-box; cursor: pointer;
  min-height: 42px; padding: 6px 9px; border: 1px solid transparent; border-radius: 9px;
}
/* The meter belongs to the hit area of the adjacent option. */
.t3p-effort-level::before { content: ""; position: absolute; inset-block: -1px; inset-inline-end: 100%; width: 27px; }
.t3p-effort-level > span {
  flex: 1; font-size: 14px; font-weight: 500; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;
}
.t3p-effort-level small, .t3p-effort-footer { color: var(--muted-foreground, #999); font-size: 12px; }
.t3p-effort-footer { border-top: 1px solid var(--border, #8884); padding-top: 9px; flex-wrap: wrap; }
.t3p-speed {
  display: grid; grid-auto-columns: minmax(0,1fr); gap: 4px; align-items: center;
  border-top: 1px solid var(--border,#8884); padding: 8px 0 0; font-size: 12px;
}
.t3p-speed > span:first-child { grid-area: 1 / 1 / 2 / -1; font-weight: 600; white-space: nowrap; }
.t3p-speed > kbd { grid-area: 1 / 1 / 2 / -1; justify-self: end; }
.t3p-speed [role=option] {
  grid-row: 2; border-radius: 7px; border: 1px solid var(--border,#8884); text-align: center;
  padding: 6px 1px; overflow-wrap: anywhere;
}
.t3p-speed [aria-current]::after { content: " ✓"; }
.t3p-speed [aria-disabled=true] { opacity: .5; }
.t3p-speed [aria-selected=true] {
  border-color: var(--lab-edge,#36baba); background: color-mix(in srgb, var(--lab-edge,#36baba) 19%, transparent); font-weight: 650;
}
.t3p-switch-wheel .t3p-speed {
  background: var(--wheel-bg); padding: 7px 12px; margin: 6px auto 0; border-radius: 12px;
  border: 1px solid var(--wheel-edge); max-width: 320px; flex-shrink: 0;
}
.t3p-effort-footer span + span { white-space: nowrap; }
.t3p-carousel kbd {
  padding: 0 5px; min-width: 20px; box-sizing: border-box; text-align: center; border-radius: 5px;
  border: 1px solid var(--border, #8885); font: 11px/18px var(--font-mono, monospace);
}
.t3p-effort-level kbd, .t3p-carousel-item kbd {
  color: color-mix(in srgb, var(--lab-shade) 65%, var(--popover-foreground, var(--foreground, CanvasText)));
  background: color-mix(in srgb, var(--lab-shade) 8%, transparent);
}
.t3p-effort-level[aria-disabled=true] { opacity: .45; cursor: default; }
.t3p-effort-level[aria-disabled=false][aria-selected=false]:hover { background: color-mix(in srgb, var(--lab-shade) 10%, transparent); }
.t3p-effort-level[aria-selected=true] {
  background: color-mix(in srgb, var(--lab-shade) 17%, transparent);
  border-color: color-mix(in srgb, var(--lab-edge) 64%, transparent);
}
.t3p-effort-level[aria-selected=true] > span { font-weight: 650; }
.t3p-effort-level[aria-selected=true] small { color: inherit; }
.t3p-carousel[data-t3p-effort-carousel][data-layout=horizontal] {
  width: max-content; min-width: min(280px, calc(100vw - 24px));
}
[data-layout=horizontal] .t3p-effort-scale {
  display: flex; min-width: 100%; width: max-content; padding: 19px 0 0;
}
[data-layout=horizontal] .t3p-effort-meter {
  inset: 3px 0 auto; height: 9px; width: auto; transform: none;
}
[data-layout=horizontal] .t3p-effort-meter::before {
  clip-path: inset(0 calc(100% - var(--t3p-effort-fill)) 0 0 round 8px);
}
[data-layout=horizontal] .t3p-effort-level {
  flex: 1 0 112px; min-width: 0; width: 112px; padding: 7px; gap: 3px;
  display: grid; grid-template-columns: minmax(0,1fr); align-content: center; justify-items: center;
}
[data-layout=horizontal] .t3p-effort-level::before { inset: auto -1px 100%; width: auto; height: 20px; }
[data-layout=horizontal] .t3p-effort-level > span {
  grid-column: 1 / -1; grid-row: 2; font-size: 13px; max-width: 100%;
}
[data-layout=horizontal] .t3p-effort-level kbd { grid-column: 1; grid-row: 1; }
[data-layout=horizontal] .t3p-effort-level small { position: absolute; left: calc(50% + 14px); top: 8px; font-size: 0; }
[data-layout=horizontal] .t3p-effort-level small::after { content: "✓"; font: 600 13px system-ui; color: var(--lab-edge); }
/* Keep the whole scale visible on small displays. Show the selected name in the heading. */
.t3p-carousel[data-t3p-effort-carousel][data-condensed] { width: calc(100vw - 24px); }
[data-condensed] .t3p-effort-scale { width: 100%; }
[data-condensed] .t3p-effort-level { flex: 1 1 0; min-height: 44px; padding: 4px 0 9px; }
[data-condensed] .t3p-effort-level > span, [data-condensed] .t3p-effort-level small {
  position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;
}
[data-condensed] .t3p-effort-level[aria-current]::after {
  content: ""; position: absolute; bottom: 4px; left: 50%; transform: translateX(-50%);
  width: 4px; height: 4px; border-radius: 50%; background: var(--lab-edge);
}
@media (forced-colors: active) {
  .t3p-effort-meter { border: 1px solid CanvasText; }
  .t3p-effort-meter::before { background: Highlight; forced-color-adjust: none; }
  .t3p-effort-level[aria-selected=true], .t3p-carousel-item[aria-selected=true] { border-color: Highlight; }
}
.t3p-effort-key[data-lab] { border-inline-start: 4px solid var(--lab-shade); padding-inline-start: 5px; }
.t3p-compact-row, .t3p-budget-row {
  display: flex; align-items: center; margin: 6px 0 0; gap: 4px 8px; padding: 0 2px;
}
.t3p-compact-row { align-items: stretch; flex-direction: column; }
.t3p-compact-row .t3p-btn {
  border-radius: 8px; gap: 8px; justify-content: flex-start; padding: 0 10px; height: 32px;
  border-color: color-mix(in oklab, currentColor 16%, transparent);
  background: color-mix(in oklab, currentColor 4%, transparent); font-weight: 550;
}
.t3p-compact-row .t3p-btn:not(:disabled) svg, .t3p-compact-row[data-pending] svg { color: light-dark(#0b7356, #69e5bf); }
.t3p-compact-row .t3p-btn:not(:disabled):hover {
  background: color-mix(in oklab, light-dark(#0b7356, #69e5bf) 9%, transparent);
  border-color: color-mix(in oklab, light-dark(#0b7356, #69e5bf) 35%, transparent);
}
.t3p-compact-row .t3p-btn:disabled { opacity: .65; }
.t3p-compact-row .t3p-btn kbd { padding-inline: 5px; background: color-mix(in oklab, currentColor 7%, transparent); }
.t3p-compact-row .t3p-hint:empty { display: none; }
.t3p-compact-row .t3p-hint { font-size: 11px; line-height: 1.4; }
.t3p-budget-row { flex-wrap: wrap; justify-content: space-between; }
.t3p-budget-row > .t3p-hint { flex: 1; min-width: 120px; line-height: 1.45; }
.t3p-budget-row .t3p-btn { height: 24px; padding-inline: 8px; font-size: 11px; }
.t3p-budget-row .t3p-btn[hidden] { display: none; }
.t3p-budget-row .t3p-budget-edit {
  flex-basis: 100%; display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 6px; padding-block: 3px;
}
.t3p-budget-row .t3p-budget-edit > .t3p-budget-input { grid-column: 1 / -1; width: 100%; min-width: 0; height: 30px; }
.t3p-budget-row .t3p-budget-edit .t3p-btn { justify-content: center; height: 28px; }
.t3p-budget-row .t3p-budget-edit .t3p-btn:first-of-type { background: var(--foreground, CanvasText); color: var(--background, Canvas); }
.t3p-budget-overlay {
  display: grid; place-items: center; padding-inline: 16px; background: rgb(0 0 0 / 45%);
}
.t3p-budget-card {
  width: min(440px, 100%); box-sizing: border-box; padding: 16px; display: flex; flex-direction: column; gap: 10px;
  border: 1px solid var(--border, rgb(128 128 128 / 25%)); border-radius: var(--radius, 10px);
  background: var(--popover, var(--background, #111)); color: var(--popover-foreground, var(--foreground, #eee));
  box-shadow: 0 10px 30px rgb(0 0 0 / 35%); font: 13px/1.45 var(--font-sans, system-ui, sans-serif);
}
.t3p-budget-card h2 { margin: 0; font-size: 14px; font-weight: 600; }
.t3p-budget-card p { margin: 0; }
.t3p-budget-card .t3p-hint:empty { display: none; }
.t3p-budget-actions, .t3p-budget-edit { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.t3p-budget-change { align-self: flex-start; border-color: transparent; padding-inline: 4px; color: var(--muted-foreground, #999); }
.t3p-budget-input {
  width: 90px; height: 26px; box-sizing: border-box; padding: 0 8px; font: inherit; font-size: 12px;
  border: 1px solid var(--border, rgb(128 128 128 / 25%)); border-radius: calc(var(--radius, 10px) - 2px);
  background: transparent; color: inherit;
}
.t3p-budget-input:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: 1px; }
.t3p-btn {
  display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px;
  border-radius: calc(var(--radius, 10px) - 2px); border: 1px solid var(--border, rgb(128 128 128 / 25%));
  background: transparent; color: var(--foreground, inherit); font: inherit; font-size: 12px;
  cursor: pointer; white-space: nowrap; -webkit-app-region: no-drag;
}
.t3p-btn:hover:not(:disabled) { background: color-mix(in oklab, var(--foreground, #888) 8%, transparent); }
.t3p-btn:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: 1px; }
.t3p-btn:disabled { opacity: .45; cursor: default; }
.t3p-btn[data-primary] { background: var(--primary, #4f6bff); color: var(--primary-foreground, #fff); border-color: transparent; }
.t3p-btn[data-active] { background: color-mix(in oklab, var(--primary, #4f6bff) 22%, transparent); border-color: var(--primary, #4f6bff); }
.t3p-btn svg { width: 14px; height: 14px; flex: none; }
.t3p-hint { color: var(--muted-foreground, #999); font-size: 11px; }
.t3p-media-btn { color: rgb(255 255 255 / 92%); border-color: rgb(255 255 255 / 25%); height: 32px; }
.t3p-media-btn kbd {
  padding: 0 4px; border: 1px solid rgb(255 255 255 / 25%); border-radius: 4px;
  color: rgb(255 255 255 / 75%); font: 10px/14px var(--font-mono, monospace);
}

[data-t3p-favorites-native] { display: none !important; }
.t3p-favorites { display: flex; flex-direction: column; min-height: 0; }
.t3p-favorites[data-arranged] { flex: 1; }
.t3p-favorites-toolbar { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px 8px; }
.t3p-favorites-list { overscroll-behavior: contain; list-style: none; margin: 0; padding: 3px 8px 6px; overflow: auto; }
.t3p-favorites-list[hidden] { display: none; }
.t3p-favorites-list li { display: flex; align-items: center; gap: 4px; margin: 3px 0; }
.t3p-favorites-number {
  min-width: 23px; text-align: center; font: 11px/23px var(--font-mono,monospace); border-radius: 5px;
  background: color-mix(in srgb, var(--lab-shade) 17%, transparent); border-inline-start: 3px solid var(--lab-shade);
}
.t3p-favorite-model {
  flex: 1; min-width: 0; display: block; overflow: hidden; text-overflow: ellipsis;
  text-align: left; height: auto; padding: 3px 6px; line-height: 1.2;
}
.t3p-favorite-model small { display: block; overflow: hidden; text-overflow: ellipsis; color: var(--muted-foreground, #999); }
.t3p-favorites .t3p-btn { min-height: 30px; }
.t3p-favorites li[data-movable] .t3p-favorite-model:disabled { opacity: .88; }
.t3p-favorites-grip {
  display: grid; place-items: center; height: 34px; flex: none; width: 23px; text-align: center; color: var(--muted-foreground, #999); cursor: grab;
  touch-action: none; user-select: none;
}
.t3p-favorites-list li { transition: transform 120ms ease; }
.t3p-favorites-list li[data-dragging] { position: relative; z-index: 1; opacity: 0.8; transition: none; }
.t3p-favorites-list li[data-dragging] .t3p-favorites-grip { cursor: grabbing; }
[data-t3p-project-list] { display: flex; flex-direction: column; }
[data-t3p-project-list] > [data-t3p-slot] { transition: transform 120ms ease; }
[data-t3p-project-list] > [data-t3p-dragging] { position: relative; z-index: 1; opacity: 0.85; transition: none; }
.t3p-project-slot {
  flex: none; display: inline-flex; align-items: center; gap: 2px; margin-inline-end: 6px;
  color: var(--muted-foreground, #999); cursor: grab; touch-action: none; user-select: none;
}
[data-t3p-project-list] > [data-t3p-dragging] .t3p-project-slot { cursor: grabbing; }
.t3p-project-slot { min-height: 26px; }
.t3p-project-slot:focus-visible { outline: 2px solid var(--ring,#6b8cff); border-radius: 5px; }
.t3p-project-slot kbd {
  min-width: 16px; padding: 0 3px; text-align: center; border: 1px solid var(--border, rgb(128 128 128 / 25%));
  border-radius: 4px; font: 10px/15px var(--font-mono, monospace);
}
.t3p-project-grip { width: 9px; font-size: 11px; opacity: 0.45; }
[data-t3p-slot]:hover .t3p-project-grip { opacity: 0.9; }
:not([data-t3p-project-list]) > [data-t3p-slot] .t3p-project-slot { cursor: default; }
:not([data-t3p-project-list]) > [data-t3p-slot] .t3p-project-grip { visibility: hidden; }
[data-t3p-folder-slot]::after {
  content: attr(data-t3p-folder-slot); margin-inline-start: 6px; padding: 0 3px; border-radius: 4px;
  border: 1px solid var(--border, rgb(128 128 128 / 25%)); font: 10px/14px var(--font-mono, monospace);
  color: var(--muted-foreground, #999);
}
li[data-testid="sidebar-project-folder"]:has(> [data-t3p-sidebar-project-grip]) > [data-sidebar-row] {
  padding-inline-start: calc(var(--sidebar-row-content-inset, 8px) + 18px);
}
[data-t3p-sidebar-project-grip] {
  position: absolute; inset-block: 4px; inset-inline-start: 3px; width: 20px; padding: 0;
  display: grid; place-items: center; border-radius: 4px; border: 0; background: transparent;
  color: var(--sidebar-muted-foreground, #888); font: 15px/1 sans-serif; cursor: grab; user-select: none;
}
[data-t3p-sidebar-project-grip]:is(:hover, :focus-visible) {
  background: var(--sidebar-row-hover, rgb(128 128 128 / 15%)); color: var(--sidebar-foreground, inherit);
}
[data-t3p-sidebar-project-grip]:active { cursor: grabbing; }
[data-t3p-sidebar-project-dragging] > [data-sidebar-row] { opacity: 0.55; }
[data-t3p-sidebar-project-drop] > [data-sidebar-row] {
  outline: 2px solid var(--ring, #6b8cff); outline-offset: -2px;
}
.t3p-favorites-status { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

[data-t3p-annotate-handoff],
[data-slot="dialog-backdrop"]:has(~ [data-slot="dialog-viewport"] [data-t3p-annotate-handoff]) {
  opacity: 0 !important; transition: none !important; animation: none !important;
}
:where([data-t3p-video-player]) {
  position: relative; anchor-scope: --t3p-volume; --t3p-camera-slot: 48px;
}
[data-t3p-video-player]:has(> video[data-t3p-video-slot=compact]) { --t3p-camera-slot: 36px; }
.t3p-video-capture {
  /* Small previews and browsers without media control anchors keep their entire bottom row. */
  position: absolute; top: 8px; left: 8px; z-index: 2; box-sizing: border-box;
  display: grid; place-items: center; width: 36px; height: 36px; padding: 0; overflow: clip;
  border: 0; border-radius: 50%; color: white; background: rgb(0 0 0 / 65%); cursor: pointer;
  -webkit-app-region: no-drag;
}
.t3p-video-capture[hidden] { display: none; }
.t3p-video-capture svg { width: 18px; height: 18px; pointer-events: none; }
/* Reserve a real gap after volume. Anchor to its moving edge instead of assuming
   a fixed number of native buttons or a particular seek bar height. */
video[data-t3p-video-slot]:not(:fullscreen)::-webkit-media-controls-volume-control-container {
  anchor-name: --t3p-volume; margin-right: var(--t3p-camera-slot);
}
video[data-t3p-video-slot] ~ .t3p-video-capture {
  position-anchor: --t3p-volume; top: anchor(center, 0px);
  left: calc(anchor(right, 0px) + var(--t3p-camera-slot) / 2);
  translate: -50% -50%; background: transparent;
  /* The native strip leaves layout when it hides. Remove the hit target with it. */
  --t3p-camera-size: min(40px, var(--t3p-camera-slot) - 4px, anchor-size(height, 0px));
  width: var(--t3p-camera-size); height: var(--t3p-camera-size);
}
.t3p-video-capture:hover:not(:disabled) { background: rgb(0 0 0 / 85%); }
video[data-t3p-video-slot] ~ .t3p-video-capture:hover:not(:disabled) { background: rgb(255 255 255 / 18%); }
.t3p-video-capture:focus-visible { outline: 2px solid white; outline-offset: -2px; }
.t3p-video-capture:disabled { opacity: .45; cursor: default; }
.t3p-video-capture[aria-busy=true] { cursor: progress; }
@media (hover: hover) and (pointer: fine) {
  [data-t3p-video-player]:not(:hover,:focus-within) > video:not([data-t3p-video-slot]) ~ .t3p-video-capture:not([aria-busy=true]) {
    opacity: 0; pointer-events: none;
  }
}
/* Electron draws the native window buttons above all web content. Keep both toolbars below them. */
.t3p-overlay {
  position: fixed; inset: 0; z-index: 2147483000; box-sizing: border-box;
  padding-top: calc(env(titlebar-area-y, 0px) + env(titlebar-area-height, 0px));
  -webkit-app-region: no-drag;
}
${annotationCSS}
.t3p-toast, .t3p-annotate-dismiss {
  position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 2147483001;
  pointer-events: none;
  background: #222; color: #eee; padding: 8px 14px; border-radius: 8px; font: 13px system-ui, sans-serif;
  box-shadow: 0 6px 24px rgb(0 0 0 / 40%);
}
.t3p-annotate-dismiss, body:has(.t3p-annotate) .t3p-toast {
  max-width: min(90%, 540px); width: max-content; text-align: center;
  top: calc(env(titlebar-area-y, 0px) + env(titlebar-area-height, 0px) + 46px);
  bottom: auto;
}
.t3p-annotate-dismiss:empty { opacity: 0; }
/* While the row's hover icons show, end the project name before them instead of under them. */
li[data-testid="sidebar-project-folder"]:has([data-t3p-gallery-open], [data-t3p-thread-visibility], [data-t3p-project-board-open]):is(:hover, :focus-within) [data-sidebar-row] .truncate { margin-right: 46px; }
li[data-testid="sidebar-project-folder"]:has([data-t3p-gallery-open]):has([data-t3p-thread-visibility]):is(:hover, :focus-within) [data-sidebar-row] .truncate,
li[data-testid="sidebar-project-folder"]:has([data-t3p-project-board-open]):has([data-t3p-gallery-open], [data-t3p-thread-visibility]):is(:hover, :focus-within) [data-sidebar-row] .truncate { margin-right: 70px; }
li[data-testid="sidebar-project-folder"]:has([data-t3p-project-board-open]):has([data-t3p-gallery-open]):has([data-t3p-thread-visibility]):is(:hover, :focus-within) [data-sidebar-row] .truncate { margin-right: 94px; }
${projectBoardCSS}
${projectNotesCSS}
.t3p-gallery {
  display: flex; flex-direction: column;
  background: var(--background, #111); color: var(--foreground, #eee); font: 13px/1.4 var(--font-sans, system-ui, sans-serif);
}
.t3p-gallery * { box-sizing: border-box; }
.t3p-gallery-bar {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 14px;
  border-bottom: 1px solid var(--border, rgb(128 128 128 / 25%));
}
.t3p-gallery-bar .t3p-spacer { flex: 1; }
.t3p-gallery-title { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; margin-right: 6px; max-width: 40ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t3p-gallery-icon svg { width: 16px; height: 16px; display: block; }
.t3p-gallery-input {
  height: 28px; border-radius: calc(var(--radius, 10px) - 2px); border: 1px solid var(--border, rgb(128 128 128 / 25%));
  background: var(--background, transparent); color: inherit; font: inherit; font-size: 12px; padding: 0 8px;
}
input.t3p-gallery-input { width: 200px; }
.t3p-gallery-input:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: 1px; }
.t3p-gallery-body { flex: 1; min-height: 0; position: relative; display: flex; flex-direction: column; }
.t3p-gallery-grid {
  flex: 1; min-height: 0; overflow: auto; padding: 14px; display: grid; gap: 12px; align-content: start;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  /* max-content rows: auto rows were squeezed to fit the panel height (the tiles clip, so their
     minimum height is 0), which collapsed every tile to its caption. */
  grid-auto-rows: max-content; overscroll-behavior: contain;
}
.t3p-gallery-empty { position: absolute; inset: 40% 0 auto; text-align: center; margin: 0; }
.t3p-gallery-tile {
  display: flex; flex-direction: column; padding: 0; border: 1px solid var(--border, rgb(128 128 128 / 25%));
  border-radius: var(--radius, 10px); overflow: hidden; background: color-mix(in oklab, var(--foreground, #888) 4%, transparent);
  color: inherit; font: inherit; text-align: left; cursor: pointer;
  /* Skip layout and paint for tiles far off screen; the size hint keeps the scrollbar steady. */
  content-visibility: auto; contain-intrinsic-size: auto 180px;
}
.t3p-gallery-tile:hover { border-color: var(--primary, #4f6bff); }
.t3p-gallery-tile:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: 2px; }
.t3p-gallery-thumb {
  aspect-ratio: 4 / 3; display: grid; place-items: center; overflow: hidden;
  background: repeating-conic-gradient(rgb(128 128 128 / 12%) 0 25%, transparent 0 50%) 0 0 / 16px 16px;
}
.t3p-gallery-thumb img { width: 100%; height: 100%; object-fit: contain; }
.t3p-gallery-caption { display: flex; flex-direction: column; gap: 1px; padding: 6px 8px; min-width: 0; }
.t3p-gallery-caption span, .t3p-gallery-caption small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t3p-gallery-caption small { color: var(--muted-foreground, #999); font-size: 11px; }
.t3p-gallery-lightbox {
  position: absolute; inset: 0; z-index: 1; display: grid; grid-template-columns: 1fr 300px; grid-template-rows: auto 1fr;
  background: rgb(0 0 0 / 92%); color: #eee;
}
.t3p-gallery-lightbox .t3p-btn { color: #eee; border-color: rgb(255 255 255 / 22%); }
.t3p-gallery-back { grid-column: 1 / -1; justify-self: start; margin: 10px 14px; }
.t3p-gallery-full { display: grid; place-items: center; min-height: 0; padding: 8px 16px 16px; }
.t3p-gallery-full img { max-width: 100%; max-height: 100%; object-fit: contain; box-shadow: 0 10px 40px rgb(0 0 0 / 50%); }
.t3p-gallery-details { overscroll-behavior: contain; display: flex; flex-direction: column; gap: 6px; padding: 8px 14px; border-left: 1px solid rgb(255 255 255 / 12%); overflow: auto; min-height: 0; word-break: break-word; }
.t3p-gallery-details span { color: #bbb; }
.t3p-gallery-path { font-family: var(--font-mono, ui-monospace, monospace); font-size: 11px; }
.t3p-gallery .t3p-btn, .t3p-gallery .t3p-gallery-input { min-height: 32px; }
.t3p-gallery-actions .t3p-btn { justify-content: space-between; }
.t3p-gallery-actions[aria-busy=true] .t3p-btn { opacity: .65; cursor: progress; }
.t3p-gallery-actions { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
@media (max-width: 720px) {
  .t3p-gallery-lightbox { grid-template-columns: 1fr; grid-template-rows: auto 1fr auto; }
  .t3p-gallery-details { border-left: 0; border-top: 1px solid rgb(255 255 255 / 12%); max-height: 40vh; }
  input.t3p-gallery-input { width: 100%; }
}
@media (max-width: 720px) {
  .t3p-annotate-bar .t3p-hint { display: none; }
  .t3p-annotate-bar .t3p-annotate-title { flex: 1; }
}
`;

export function toast(message, ms = 3200) {
  // One at a time: a newer message replaces the one still showing.
  // Reuse the one showing, so quick repeats (effort shortcuts) update it in place without a blink.
  const container = document.fullscreenElement ?? document.body;
  let el = document.querySelector(".t3p-toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "t3p-toast";
    el.setAttribute("role", "status");
  }
  if (el.parentElement !== container) container.append(el);
  el.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), ms);
}
let toastTimer = 0;
