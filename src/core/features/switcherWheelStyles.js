export const switcherWheelCSS = `
.t3p-switch-wheel {
  --wheel-bg: var(--popover, var(--background, #24272d));
  --wheel-ink: var(--popover-foreground, var(--foreground, #eee));
  --wheel-muted: var(--muted-foreground, #a4a7af);
  --wheel-key: var(--ring, #789eff);
  --wheel-edge: var(--border, #8885);
  position: fixed; width: var(--wheel-size); z-index: 2147483001;
  color: var(--wheel-ink); font: 13px/1.3 var(--font-sans, system-ui, sans-serif);
  user-select: none; -webkit-app-region: no-drag; overscroll-behavior: contain;
}
.t3p-switch-wheel * { box-sizing: border-box; }
.t3p-wheel-ring {
  position: relative; width: 100%; aspect-ratio: 1; border-radius: 50%;
  background: var(--wheel-bg); box-shadow: 0 14px 55px #0005, 0 0 0 1px var(--wheel-edge); overflow: hidden;
}
.t3p-wheel-ring > svg { display: block; width: 100%; height: 100%; }
.t3p-wheel-ring > svg > path {
  stroke: var(--wheel-edge); stroke-width: 1; fill: color-mix(in srgb, var(--lab-shade) var(--lab-strength), var(--wheel-bg));
  cursor: pointer;
}
.t3p-wheel-ring > svg > path[data-active] { fill: color-mix(in srgb, var(--lab-shade) 34%, var(--wheel-bg)); stroke: var(--lab-edge); stroke-width: 1.8; }
.t3p-wheel-ring .t3p-wheel-color { fill: none; stroke: var(--lab-shade); stroke-width: 4; stroke-linecap: round; pointer-events: none; }
.t3p-wheel-hub[data-preview] { border-color: var(--lab-edge); }
.t3p-wheel-hub[data-preview] span { color: color-mix(in srgb, var(--lab-edge) 55%, var(--wheel-ink)); }
.t3p-wheel-ring > svg > path[data-disabled] { cursor: default; fill: var(--wheel-bg); }
.t3p-wheel-option {
  display: grid; grid-template-columns: minmax(0, 1fr); gap: 3px; justify-items: center;
  position: absolute; transform: translate(-50%, -50%); text-align: center; pointer-events: none;
}
.t3p-wheel-option strong, .t3p-wheel-option small {
  display: block; max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
}
.t3p-wheel-option strong { font-size: clamp(11px, calc(var(--wheel-size) * .031), 14px); font-weight: 590; }
.t3p-wheel-option small, .t3p-wheel-hub small { font-size: 11px; color: var(--wheel-muted); }
.t3p-wheel-slot { position: relative; display: flex; align-items: center; gap: 4px; }
.t3p-switch-icon { flex: none; width: 18px; height: 18px; color: var(--lab-edge); object-fit: contain; border-radius: 4px; }
.t3p-wheel-slot kbd {
  text-align: center; background: var(--background, #191a1e); color: inherit; border: 1px solid var(--wheel-edge);
  border-radius: 6px; min-width: 21px; padding: 2px 4px; font: 550 11px/15px var(--font-mono, monospace);
}
.t3p-wheel-slot i { position: absolute; left: calc(100% + 4px); color: light-dark(#137849,#5edf9e); font: bold 14px system-ui; }
.t3p-wheel-option[aria-selected="true"] kbd { border-color: var(--lab-edge); }
.t3p-wheel-option small { color: color-mix(in srgb, var(--wheel-ink) 75%, transparent); }
.t3p-switch-wheel[data-dense] .t3p-wheel-option small { display: none; }
.t3p-switch-wheel[data-dense] .t3p-wheel-hub { gap: 3px; }
.t3p-switch-wheel[data-dense] .t3p-wheel-hub strong { font-size: 13px; -webkit-line-clamp: 2; }
.t3p-switch-wheel[data-dense] .t3p-wheel-hub span { font-size: 9px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
[data-compact] .t3p-wheel-option kbd { border-inline-start: 4px solid var(--lab-shade); }
.t3p-wheel-option[aria-disabled="true"] { opacity: .5; cursor: default; }
.t3p-wheel-hub {
  position: absolute; top: calc(var(--wheel-size) / 2); left: 50%; transform: translate(-50%, -50%);
  display: grid; grid-template-columns: minmax(0,1fr); align-content: center; gap: 5px;
  text-align: center; width: 36%; aspect-ratio: 1; border-radius: 50%; border: 1px solid var(--wheel-edge);
  background: var(--background, #191a1e); padding: 0 8px;
}
.t3p-wheel-hub span { color: var(--wheel-muted); font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .1em; }
.t3p-wheel-hub strong { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.t3p-wheel-help {
  width: max-content; max-width: 100%; margin: 8px auto 0; display: flex;
  align-items: center; justify-content: center; padding: 6px 10px; border-radius: 12px; border: 1px solid var(--wheel-edge);
  color: var(--wheel-ink); background: var(--wheel-bg); font-size: 11px; box-shadow: 0 4px 16px #0002;
}
.t3p-wheel-help > span { overflow-wrap: anywhere; text-align: center; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.t3p-wheel-pages { display: flex; white-space: nowrap; gap: 4px; align-items: center; margin: -4px 7px -4px -6px; }
.t3p-wheel-pages:empty { display: none; }
.t3p-wheel-pages button { border: 0; border-radius: 6px; background: transparent; color: inherit; width: 28px; height: 28px; cursor: pointer; font-size: 18px; }
.t3p-wheel-pages button:hover { background: var(--accent, #8882); }
.t3p-switch-wheel[data-compact] {
  left: 50% !important; top: 50% !important; transform: translate(-50%, -50%); width: min(380px, calc(100vw - 20px));
  padding: 8px; border-radius: 12px; background: var(--wheel-bg); box-shadow: 0 14px 55px #0006;
  display: flex; flex-direction: column; max-height: calc(100dvh - 24px);
}
[data-compact] .t3p-wheel-ring { aspect-ratio: auto; overflow: auto; border-radius: 6px; box-shadow: none; overscroll-behavior: contain; }
[data-compact] .t3p-wheel-option {
  position: static; width: 100% !important; transform: none; grid-template-columns: 36px minmax(0,1fr) minmax(0,30%);
  align-items: center; justify-items: start; padding: 7px; cursor: pointer; pointer-events: auto; border-radius: 6px;
}
[data-compact] .t3p-wheel-option[aria-selected="true"] { background: color-mix(in srgb, var(--lab-shade) 24%, var(--wheel-bg)); }
[data-compact][data-t3p-carousel="projects"] .t3p-wheel-option { grid-template-columns: 64px minmax(0,1fr); }
[data-compact][data-t3p-carousel="effort"] .t3p-wheel-option { grid-template-columns: 42px minmax(0,1fr); }
[data-compact] .t3p-wheel-hub { order: -1; position: static; transform: none; aspect-ratio: auto; width: 100%; border: 0; background: none; border-radius: 0; padding: 6px; }
[data-compact] .t3p-wheel-hub span { display: none; }
[data-compact] .t3p-wheel-help { width: 100%; box-shadow: none; border: none; }
@media (forced-colors: active) {
  .t3p-wheel-ring path[data-active] { stroke: Highlight; forced-color-adjust: none; fill: Canvas; }
  .t3p-wheel-option[aria-selected=true] { outline: 2px solid Highlight; }
}
`;
