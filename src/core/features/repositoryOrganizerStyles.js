export const REPOSITORY_ORGANIZER_CSS = `
[data-t3p-repo-managed] { reading-flow: flex-visual; }
[data-t3p-repo-managed] > * { order: var(--t3p-repo-order, 0); }
[data-t3p-repo-managed] > [data-t3p-repo-tail] { order: 1000001; }
[data-t3p-repo-managed] > .t3p-repo-organize { order: 1; }
[data-t3p-repo-managed] > .t3p-repo-more { order: 1000000; }
[data-t3p-repo-hidden] { display: none !important; }
.t3p-repo-organize, .t3p-repo-more {
  border: 0; border-radius: 6px; min-height: 32px; padding-inline: 12px;
  background: transparent; color: var(--muted-foreground, #999); cursor: pointer;
  text-align: start; font: inherit; font-size: 12px;
}
.t3p-repo-more { padding-inline-start: 26px; }
.t3p-repo-organize:hover, .t3p-repo-more:hover {
  background: color-mix(in oklab, var(--foreground, #888) 8%, transparent);
  color: var(--foreground, inherit);
}
.t3p-repo-organize:focus-visible, .t3p-repo-more:focus-visible, .t3p-repo-tools input:focus-visible {
  outline: 2px solid var(--ring, #6b8cff); outline-offset: -2px;
}
.t3p-repo-dialog {
  position: fixed; inset: 0; margin: auto; width: min(520px, calc(100vw - 24px));
  max-height: min(640px, calc(100dvh - 24px)); box-sizing: border-box;
  padding: 12px; overflow: hidden;
  border: 1px solid var(--border, rgb(128 128 128 / 25%)); border-radius: var(--radius, 10px);
  background: var(--popover, var(--background, #111)); color: var(--popover-foreground, var(--foreground, #eee));
  box-shadow: 0 10px 30px rgb(0 0 0 / 35%); font: 13px/1.4 var(--font-sans, system-ui, sans-serif);
  -webkit-app-region: no-drag;
}
.t3p-repo-dialog[open] { display: flex; flex-direction: column; gap: 8px; }
.t3p-repo-dialog::backdrop { background: rgb(0 0 0 / 45%); }
.t3p-repo-dialog header, .t3p-repo-tools, .t3p-repo-dialog li { display: flex; align-items: center; gap: 6px; }
.t3p-repo-dialog h2 { flex: 1; margin: 0; font-size: 15px; font-weight: 600; }
.t3p-repo-tools { flex-wrap: wrap; }
.t3p-repo-tools input {
  flex: 1; min-width: 120px; padding: 5px 8px; border-radius: 6px;
  background: transparent; color: inherit; border: 1px solid var(--border, rgb(128 128 128 / 25%));
}
.t3p-repo-dialog ul { min-height: 0; margin: 0; padding: 0; overflow: auto; overscroll-behavior: contain; }
.t3p-repo-dialog li { min-height: 38px; padding: 4px; border-top: 1px solid var(--border, rgb(128 128 128 / 25%)); }
.t3p-repo-name { flex: 1; min-width: 0; }
.t3p-repo-name > * { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.t3p-repo-name small, .t3p-repo-dialog li[data-hidden] .t3p-repo-name { color: var(--muted-foreground, #999); }
.t3p-repo-dialog li button { min-width: 28px; justify-content: center; }
`;
