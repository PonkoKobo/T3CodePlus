export const toolPanelCSS = `
[data-t3p-menu].t3p-menu {
  --tk-subtle: color-mix(in srgb, var(--foreground,#888) 6%, transparent);
  --tk-tint: color-mix(in srgb, var(--ring,#6e9aff) 15%, transparent);
  --tk-line: var(--border, #8884);
  --tk-muted: var(--muted-foreground,#999);
  --tk-surface: var(--popover,var(--background, #202125));
  width: min(552px, calc(100vw - 16px)); padding: 0; display: flex; flex-direction: column;
  overflow: hidden; overscroll-behavior: contain; border-radius: 16px;
  box-shadow: 0 16px 48px #0003, 0 2px 8px #0001;
}
[data-t3p-menu] *, .t3p-import * { box-sizing: border-box; }
[data-t3p-menu] [hidden], .t3p-import [hidden] { display: none !important; }
[data-t3p-menu] :is(button,input,select):focus-visible, .t3p-import :focus-visible {
  outline: 2px solid var(--ring,#739cff); outline-offset: 1px;
}
[data-t3p-menu] .t3p-menu-heading {
  display: flex; align-items: center; gap: 8px; padding: 12px 14px 9px 18px;
  border: none; flex-wrap: wrap; font-size: 15px;
}
.t3p-menu-heading strong { display:flex; align-items:center; gap:8px; font-weight:620; }
.t3p-menu-heading svg { width:16px; height:16px; }
.t3p-menu-heading strong svg { color:light-dark(#14734f,#6ee7b7); }
.t3p-panel-version { font: 11px var(--font-mono,monospace); color: var(--tk-muted); }
.t3p-menu-heading button, .t3p-panel-tabs button {
  border: 0; background:none; color:var(--tk-muted); cursor:pointer; border-radius:8px; font:inherit;
}
.t3p-menu-heading button { margin-left:auto; display:grid; place-items:center; width:30px; height:30px; }
.t3p-menu-heading small { flex-basis:100%; }
.t3p-panel-tabs {
  display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:3px;
  margin:0 14px; padding:3px; background:var(--tk-subtle); border-radius:11px;
}
.t3p-panel-tabs button { min-height:32px; padding:3px; font-size:12px; font-weight:550; }
.t3p-menu-heading button:hover, .t3p-panel-tabs button:hover { color:inherit; background:var(--tk-subtle); }
.t3p-panel-tabs button[aria-selected="true"] {
  background:var(--tk-surface); color:inherit; box-shadow:0 1px 3px #0002, 0 0 0 1px var(--tk-line);
}
.t3p-panel-search {
  display:flex; align-items:center; gap:8px; margin:12px 14px 6px; padding:0 10px;
  border:1px solid var(--tk-line); border-radius:9px; color:var(--tk-muted);
}
.t3p-menu [data-search-item] .t3p-board-menu-action { margin-left: 8px; }
.t3p-menu [data-search-item] .t3p-board-menu-action:first-child { margin-left: 10px; }
.t3p-panel-search svg { width:16px; height:16px; }
[data-t3p-menu] .t3p-panel-search input {
  background:none; color:var(--foreground,inherit); border:0; outline:none; font:inherit; flex:1;
  box-shadow:none; width:0; min-width:0; min-height:35px; padding:0;
}
.t3p-panel-search:focus-within { border-color:color-mix(in srgb, var(--ring,#719ffc) 75%, var(--tk-line)); }
.t3p-panel-scroll { overflow:auto; min-height:0; overscroll-behavior:contain; padding:6px 14px 14px; scrollbar-width:thin; }
.t3p-panel-empty { padding:20px 6px; text-align:center; color:var(--tk-muted); }
.t3p-panel-section + .t3p-panel-section { padding-top:10px; margin-top:9px; border-top:1px solid var(--tk-line); }
[data-t3p-menu] .t3p-menu-subheading { margin:5px 4px 6px; font-size:10.5px; }
.t3p-key {
  font: 11px/16px var(--font-mono, monospace); border-radius:5px; padding:1px 5px;
  border:1px solid var(--border,#8884); color:var(--muted-foreground,#aaa);
  background:color-mix(in srgb, var(--foreground,#888) 4%, transparent); white-space:nowrap;
}
.t3p-tool, .t3p-key-row {
  display:flex; align-items:center; gap:12px; width:100%; min-height:36px;
  font:inherit; color:inherit; text-align:left; padding:6px; background:none; border:0;
}
.t3p-key-row { justify-content:space-between; font-size:12px; min-height:33px; }
.t3p-key-row .t3p-key { max-width:55%; white-space:normal; text-align:right; }
.t3p-tool { min-height:55px; border-radius:10px; cursor:pointer; padding:8px; }
.t3p-tool:hover:not(:disabled),.t3p-tool:focus-visible { background:var(--tk-subtle); }
.t3p-tool:active:not(:disabled),[data-t3p-menu] .t3p-btn:active:not(:disabled) { background:var(--tk-tint); }
.t3p-tool:disabled { opacity:.58; cursor:default; }
.t3p-tool-icon {
  display:grid; place-items:center; width:34px; height:34px; flex:none; border-radius:9px;
  background:var(--tk-tint); color:color-mix(in srgb, var(--ring,#709fff) 52%,var(--foreground,#eee));
}
.t3p-tool-icon svg { width:18px; height:18px; }
.t3p-tool > svg { color:var(--tk-muted); width:15px; height:15px; flex:none; }
.t3p-tool-text { display:grid; flex:1; min-width:0; gap:3px; overflow-wrap:anywhere; }
.t3p-tool-text strong { font-weight:560; }
.t3p-menu .t3p-tool-text small { font-size:12px; }
[data-t3p-menu] .t3p-menu-row { min-height:34px; gap:10px; padding:8px; border-radius:8px; }
[data-t3p-menu] .t3p-menu-row input[type=checkbox] { width:16px; height:16px; margin-top:1px; cursor:inherit; }
[data-t3p-menu] .t3p-menu-row span { overflow-wrap:anywhere; min-width:0; }
[data-t3p-menu] .t3p-menu-row kbd { white-space:normal; line-height:1.7; }
[data-t3p-menu] .t3p-menu-grid { padding-top:0; }
[data-t3p-menu] .t3p-menu-column, [data-t3p-menu] .t3p-menu-section { min-width:0; }
[data-t3p-menu] .t3p-btn, .t3p-import .t3p-btn { min-height:32px; }
[data-t3p-menu] .t3p-web-ui-scale { margin-bottom:12px; }
.t3p-layouts { padding: 0 0 12px; margin-bottom: 12px; border-bottom: 1px solid var(--tk-line); }
.t3p-layouts .t3p-menu-subheading { display: flex; align-items: center; justify-content: space-between; }
.t3p-layouts .t3p-menu-subheading span { font-size: 11px; font-weight: 450; text-transform: none; letter-spacing: 0; }
.t3p-layout-row {
  display: grid; grid-template-columns: 116px minmax(0, 1fr); align-items: center;
  gap: 8px; padding: 5px 4px; font-size: 12px;
}
.t3p-layout-caption { display: flex; flex-direction: column; gap: 2px; align-items: start; font-weight: 550; }
.t3p-layout-caption .t3p-key { padding: 0; border: 0; background: none; font-size: 10.5px; }
.t3p-layout-options {
  display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr);
  background: var(--tk-subtle); padding: 3px; gap: 3px; border-radius: 10px;
}
.t3p-layout-options label {
  position: relative; display: flex; align-items: center; justify-content: center; text-align: center;
  gap: 6px; min-height: 32px; border-radius: 7px; color: var(--tk-muted); cursor: pointer;
}
.t3p-layout-options svg { width: 15px; height: 15px; flex: none; }
.t3p-layout-options input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
.t3p-layout-options label:hover { background: var(--tk-subtle); color: inherit; }
.t3p-layout-options label:has(:checked) {
  background: var(--tk-surface); color: inherit; font-weight: 600;
  box-shadow: 0 1px 3px #0002, 0 0 0 1px var(--tk-line);
}
.t3p-layout-options label:has(:checked) svg { color: light-dark(#14734f, #6ee7b7); }
.t3p-layout-options label:has(:focus-visible) { outline: 2px solid var(--ring,#739cff); outline-offset: 1px; }
@media (max-width: 510px) {
  .t3p-layout-row { grid-template-columns: minmax(0,1fr); gap: 4px; }
  .t3p-layout-caption { flex-direction: row; align-items: center; justify-content: space-between; }
}
@media (max-width: 395px) {
  .t3p-layout-options label { flex-direction: column; gap: 2px; font-size: 11px; min-height: 42px; }
}
@media (pointer: coarse) { .t3p-layout-options label { min-height: 44px; } }
@media (forced-colors: active) { .t3p-layout-options label:has(:checked) { outline: 2px solid Highlight; } }
.t3p-menu, .t3p-overlay, .t3p-carousel-list, .t3p-gallery-full { overscroll-behavior:contain; }
.t3p-menu-section.t3p-shortcut-sync {
  margin-top: 10px; padding: 12px; border-radius: 12px; border: 1px solid var(--tk-line);
  display: grid; gap: 8px; overflow-wrap: anywhere; font-size: 13px;
}
.t3p-shortcut-sync > .t3p-menu-subheading { margin: 0; }
.t3p-shortcut-sync p { color: var(--tk-muted); margin: 0; line-height: 1.5; font-size: 12px; }
.t3p-shortcut-sync code { color: var(--foreground,inherit); font-size: 12px; }
.t3p-shortcut-sync select {
  width: 100%; height: 36px; margin-top: 10px; min-width: 0; background: var(--tk-surface);
  padding-inline: 8px; color: inherit; border: 1px solid var(--tk-line); border-radius: 8px;
}
.t3p-shortcut-sync [data-setup] { min-width: 0; }
.t3p-shortcut-sync [role=status] { font-size: 12px; color: var(--tk-muted); }
.t3p-shortcut-sync [role=status]:empty { display: none; }
.t3p-shortcut-sync [role=status][data-error] { color: light-dark(#994111,#ffb88a); }
.t3p-sync-buttons { display: flex; gap: 8px; flex-wrap: wrap; }
.t3p-sync-buttons [data-connect] { background: var(--tk-tint); }
.t3p-overlay.t3p-import {
  display:grid; place-items:center; background:#090b1080; color:var(--popover-foreground,var(--foreground,#eee)); font:13px var(--font-sans,system-ui,sans-serif);
}
.t3p-import-card { background:var(--popover,var(--background,#202125)); width:min(412px,calc(100vw - 24px)); padding:16px; border-radius:16px; border:1px solid var(--border,#8885); box-shadow:0 14px 46px #0004; }
.t3p-import-zone { display:grid; gap:12px; padding:32px 10px; justify-items:center; border:1px dashed var(--border,#8885); border-radius:12px; }
.t3p-import-zone[data-over] { background: color-mix(in srgb,var(--ring,#709cff) 15%,transparent); }
.t3p-import-zone strong { font-size:17px; font-weight:550; }
.t3p-import-zone svg { width:24px; height:24px; }
.t3p-import-card footer { display:flex; justify-content:flex-end; gap:8px; margin-top:16px; }
.t3p-import-card [role=status]:not(:empty) { margin-top:12px; }
@media (max-height:420px) {
  [data-t3p-menu] .t3p-menu-heading { padding-block:3px; }
  .t3p-panel-search { margin-block:6px 0; }
  .t3p-import-zone { padding:12px; }
}
@media (pointer:coarse) {
  [data-t3p-menu] :is(.t3p-menu-row,.t3p-btn,.t3p-panel-tabs button), .t3p-import .t3p-btn { min-height:44px; }
  [data-t3p-menu] .t3p-panel-search input { font-size:16px; min-height:42px; }
}
`;
