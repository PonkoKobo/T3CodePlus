export const annotationCSS = `
.t3p-annotate {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr); grid-template-columns: minmax(0, 1fr);
  background: #131416; color: #eee; font: 13px/1.4 var(--font-sans, system-ui, sans-serif);
}
.t3p-annotate { color-scheme: dark; overscroll-behavior: contain; isolation: isolate; }
.t3p-annotate[aria-busy="true"] { cursor: progress; }
.t3p-annotate [hidden] { display: none !important; }
.t3p-annotate kbd { font: 11px/1.3 var(--font-mono, monospace); color: inherit; opacity: .7; }
.t3p-annotate * { box-sizing: border-box; }
.t3p-annotate .t3p-btn { height: 32px; justify-content: center; color: #eee; border-color: #ffffff36; border-radius: 7px; }
.t3p-annotate .t3p-btn:hover:not(:disabled) { background: #ffffff14; }
.t3p-annotate :is(button, input):focus-visible { outline: 2px solid #80b8ff; outline-offset: 1px; }
.t3p-annotate :is(textarea, input) { overscroll-behavior: contain; }
.t3p-annotate-bar {
  display: flex; align-items: center; gap: 6px; padding: 8px 14px; min-width: 0;
}
.t3p-annotate-title { font-weight: 600; max-width: 32ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t3p-annotate-bar .t3p-hint { flex: 1; min-width: 0; color: #9a9ca3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin: 0 8px; }
.t3p-stage { display: grid; grid-template-rows: minmax(0, 1fr) auto; min-height: 0; min-width: 0; padding: 4px 14px 14px; gap: 10px; }
/* Scrolls when zoomed in. Auto margins center the canvas only while it fits, so no part of a
   zoomed image ends up beyond the scrollable area. */
.t3p-board { display: grid; overflow: auto; container-type: size; margin: 1px; overscroll-behavior: contain; }
/* Fill the space, enlarging small images up to 2x. */
.t3p-board canvas {
  display: block; margin: auto; height: auto; max-width: none; max-height: none;
  width: calc(min(calc(var(--board-width) * 2), 100cqw, calc(100cqh * var(--board-ratio))) * var(--zoom, 1));
  background: #191a1d; border-radius: 8px; outline: 1px dashed rgb(255 255 255 / 10%);
  touch-action: none; cursor: crosshair;
}
.t3p-annotate-dock { display: grid; justify-items: center; gap: 8px; min-width: 0; width: 100%; margin-inline: auto; }
.t3p-annotate-composer {
  display: grid; gap: 4px; width: min(100%, 780px); min-width: 0; padding: 6px;
  border: 1px solid rgb(255 255 255 / 16%); border-radius: 22px; background: #202125;
}
.t3p-annotate-composer:focus-within { border-color: var(--ring, #6b8cff); }
.t3p-annotate-message { display: flex; align-items: flex-end; gap: 6px; padding-left: 8px; }
.t3p-annotate .t3p-annotate-message textarea {
  flex: 1; min-width: 0; max-height: 30vh; padding: 6px 0; border: 0; border-radius: 0; background: none;
  color: inherit; font: inherit; resize: none; outline: none; field-sizing: content;
}
.t3p-mark-notes {
  list-style: none; margin: 0; padding: 0 2px 4px; max-height: min(20vh, 148px); overflow: auto;
  overscroll-behavior: contain; border-bottom: 1px solid rgb(255 255 255 / 12%);
}
.t3p-mark-notes button {
  display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 6px; min-height: 32px;
  border: 0; border-radius: 8px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer;
}
.t3p-mark-notes button:is(:hover, [aria-expanded="true"]) { background: rgb(255 255 255 / 9%); }
.t3p-mark-notes button:focus-visible { outline: 1px solid var(--ring, #6b8cff); outline-offset: -1px; }
.t3p-mark-preview { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.t3p-mark-preview[data-empty] { color: #a7a8af; }
.t3p-send {
  flex: none; height: 34px; border-radius: 18px; border: 0; padding: 0 14px; cursor: pointer;
  display: flex; align-items: center; gap: 10px; background: #f4f5f7; color: #141416;
  font: 600 12px/1.4 var(--font-sans, system-ui, sans-serif); white-space: nowrap;
}
.t3p-send:hover:not(:disabled) { background: #d9e7ff; }
.t3p-send:disabled { opacity: 0.5; cursor: default; }
.t3p-send:focus-visible { outline: 2px solid var(--ring, #6b8cff); outline-offset: 2px; }
.t3p-pop {
  position: absolute; z-index: 2; width: min(306px, calc(100vw - 16px)); display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 8px; align-items: start;
  padding: 8px; border-radius: 12px; background: #202125; border: 1px solid rgb(255 255 255 / 16%);
  box-shadow: 0 12px 32px rgb(0 0 0 / 50%);
}
.t3p-pop[hidden] { display: none; }
.t3p-mark-number { min-width: 22px; height: 22px; padding-inline: 3px; flex: none; border-radius: 999px; display: grid; place-items: center; font-weight: 600; font-size: 12px; line-height: 1; }
.t3p-pop .t3p-mark-number { margin-top: 3px; }
.t3p-pop textarea {
  width: 100%; min-height: 28px; max-height: 40vh; padding: 4px 2px; border: 0; background: none; color: #eee;
  font: inherit; resize: none; outline: none; field-sizing: content;
}
.t3p-pop-actions { grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.t3p-pop [data-pop-remove] { background: none; border: 0; color: #ccc; cursor: pointer; font: inherit; font-size: 12px; height: 32px; padding: 0 8px; border-radius: 6px; }
.t3p-pop [data-pop-remove]:hover { color: #ffacac; background: #ff4d4d17; }
.t3p-annotate [data-pop-save] { background: #404958; }
@media (hover: none) and (pointer: coarse) {
  .t3p-annotate {
    top: var(--annotate-top, 0px); height: var(--annotate-height, auto);
    container-type: size; overflow: clip;
  }
  .t3p-annotate .t3p-mark-notes { max-height: min(20cqh, 148px); }
  .t3p-annotate .t3p-annotate-message textarea, .t3p-annotate .t3p-pop textarea {
    field-sizing: fixed; height: 36px; max-height: none; font-size: 16px; overflow: auto;
  }
  .t3p-annotate-message[data-above-keyboard] {
    position: relative; z-index: 3; translate: 0 calc(-1 * var(--annotate-note-lift));
    border-radius: 12px; background: #202125; box-shadow: 0 0 0 6px #202125;
  }
}
.t3p-annotate-tools {
  display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px 8px;
  max-width: 100%; min-width: 0; padding: 4px 6px; border: 1px solid rgb(255 255 255 / 14%); border-radius: 12px; background: #242529;
}
.t3p-annotate-tools > div { display: flex; align-items: center; gap: 3px; }
.t3p-annotate-numbering { display: flex; align-items: center; gap: 4px; white-space: nowrap; }
.t3p-annotate-numbering input {
  width: 54px; height: 30px; box-sizing: border-box; padding: 2px 3px; border-radius: 4px;
  border: 1px solid rgb(255 255 255 / 20%); background: #202125; color: inherit; font: inherit;
}
.t3p-annotate-tools .t3p-btn { padding-inline: 6px; border-color: transparent; }
.t3p-annotate-tools .t3p-btn[aria-pressed="true"] { color: #c1dcff; background: #344862; border-color: #587caa; }
.t3p-annotate-tools .t3p-btn[aria-pressed="true"]:hover { background: #3a5271; }
.t3p-annotate-tools [data-tool] svg { width: 16px; height: 16px; }
.t3p-annotate-tools [data-palette] { gap: 4px; }
.t3p-annotate-tools [data-palette] span { width: 19px; height: 19px; border-radius: 50%; border: 1px solid #ffffff5c; }
.t3p-annotate-tools [data-palette] svg { width: 10px; }
.t3p-annotate-tools :is([data-act="zoom-out"],[data-act="zoom-in"]) { min-width: 32px; font-size: 17px; }
.t3p-annotate-tools [data-act="zoom-fit"] { width: 48px; font-variant-numeric: tabular-nums; }
.t3p-ink, .t3p-discard > div {
  background: #242529; box-shadow: 0 12px 38px #0009; border: 1px solid #ffffff28; border-radius: 14px;
  padding: 12px; display: grid; gap: 10px; min-width: 0; overflow: auto; overscroll-behavior: contain; max-height: calc(100% - 12px);
}
.t3p-ink { position: absolute; z-index: 5; width: min(294px, calc(100vw - 12px)); }
.t3p-ink > div { display: flex; align-items: center; justify-content: space-between; min-width: 0; }
.t3p-ink input { background: #17181c; border: 1px solid #ffffff30; border-radius: 6px; height: 32px; color: #eee; }
.t3p-ink input[type=color] { padding: 1px 3px; width: 38px; cursor: pointer; }
.t3p-ink [data-hex] { flex: 1; margin-inline: 6px; min-width: 0; font: 13px monospace; padding: 0 8px; }
.t3p-ink [aria-invalid=true] { border-color: #ff8d8d; }
.t3p-ink [role=status] { color: #ffb5ad; font-size: 12px; }
.t3p-swatch { display: grid; place-items: center; width: 32px; height: 34px; padding: 0; background: none; border: 0; cursor: pointer; border-radius: 50%; }
.t3p-swatch::after { content: ""; width: 22px; height: 22px; border-radius: 50%; border: 1px solid #ffffff36; background: var(--ink); }
.t3p-swatch:hover::after { outline: 1px solid #fffa; outline-offset: 2px; }
.t3p-swatch[aria-pressed=true]::after { outline: 2px solid white; outline-offset: 2px; }
.t3p-loupe {
  z-index: 4; position: absolute; display: grid; justify-items: center; gap: 6px; padding: 6px;
  background: #202125; border-radius: 10px; font: 12px monospace; pointer-events: none; box-shadow: 0 2px 16px #0008;
}
.t3p-loupe canvas { width: 81px; height: 81px; image-rendering: pixelated; border-radius: 5px; }
.t3p-loupe::after { content: ""; width: 9px; height: 9px; position: absolute; top: 42px; border: 1px solid #fff; outline: 1px solid #111; box-sizing: border-box; }
.t3p-discard { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; background: #0008; padding: 12px; }
.t3p-discard > div { width: min(330px, 100%); padding: 18px; }
.t3p-discard strong { font-size: 15px; }
.t3p-discard p { color: #c6c7cc; margin: 0 0 6px; }
.t3p-discard > div > div { display: flex; justify-content: end; gap: 8px; }
.t3p-discard .t3p-btn[data-discard] { background: #942f35; border-color: #c85d62; }
.t3p-discard .t3p-btn[data-discard]:hover:not(:disabled) { background: #a9383e; }
@media (max-width: 1140px) {
  .t3p-annotate-tools kbd { display: none; }
}
@media (max-width: 980px) {
  .t3p-annotate-tools [data-tool] span { display: none; }
  .t3p-annotate-tools [data-tool] { width: 34px; }
}
@media (max-width: 740px) {
  .t3p-stage { padding: 0 5px max(6px, env(safe-area-inset-bottom)); gap: 6px; }
  .t3p-annotate-bar { padding: 6px 8px; }
  .t3p-annotate-dock { gap: 4px; }
  .t3p-annotate-tools { gap: 3px 4px; max-width: min(100%, 468px); padding: 4px; }
  .t3p-annotate-tools > div { gap: 1px; }
  .t3p-annotate-tools [data-tool] { width: 36px; height: 36px; }
  .t3p-annotate-tools .t3p-btn { padding-inline: 5px; }
  .t3p-annotate-tools .t3p-annotate-numbering { font-size: 12px; }
  .t3p-annotate-tools .t3p-annotate-numbering input { width: 44px; }
  .t3p-send kbd { display: none; }
}
@media (max-height: 500px) {
  .t3p-mark-notes { max-height: 52px; }
  .t3p-annotate-bar { padding-block: 3px; }
  .t3p-annotate-dock, .t3p-stage { gap: 3px; }
}
`;
