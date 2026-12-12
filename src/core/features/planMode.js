import { composerHandle } from "../pickerDriver.js";
import { hammerIcon, svgIcon } from "../icons.js";
import { findPropsUp } from "../react.js";
import { hookStartTurn } from "../startTurn.js";
import { toast } from "../styles.js";

const PICKER = "button[data-chat-provider-model-picker]";
const BUTTON = "[data-t3p-plan-mode]";
const IMPLEMENT = "[data-t3p-implement-plan]";
const FORM = "[data-chat-composer-form]";
const CONTENT_FIELDS = ["images", "files", "terminalContexts", "previewAnnotations", "reviewComments",
  "threadContexts", "environmentContexts"];
const PLAN_PROVIDERS = new Set(["codex", "claudeAgent"]);

// Match shipped entry points before importing the renderer's minified command and Effect exports.
const RENDERERS = [
  {
    entry: ["main-GgskcymW.js", "entities-Cv_YurUT.js"],
    commands: "entities-Cv_YurUT.js", environment: "it",
    effect: "network-DUK9MIbu.js", flatMap: "Wp", map: "hm",
  },
  {
    entry: ["index-BNBi1eLN.js", "main-BrVAFskQ.js", "issuePresentation-B5GmOMfm.js"],
    commands: "issuePresentation-B5GmOMfm.js", environment: "df",
    effect: "themeResolver-BZZPNnUD.js", flatMap: "Gh", map: "gg",
  },
  {
    entry: ["index-Cs_UnV4T.js", "main-BhaM5q58.js", "collapsible-DDFZ63O2.js"],
    commands: "collapsible-DDFZ63O2.js", environment: "Hv",
    effect: "diffRendering-DymrpUg7.js", flatMap: "AF", map: "UF",
  },
];

function rendererAsset() {
  const urls = [
    ...Array.from(document.querySelectorAll('script[type="module"][src], link[rel="modulepreload"][href]'),
      (element) => element.src || element.href),
    ...performance.getEntriesByType("resource").map(({ name }) => name),
  ];
  for (const url of urls) {
    const asset = new URL(url, location.href);
    if (asset.protocol !== location.protocol || asset.host !== location.host) continue;
    const renderer = RENDERERS.find(({ entry }) => entry.some((name) => asset.pathname === `/assets/${name}`));
    if (renderer) return { asset, renderer };
  }
  return null;
}

export function attachPlanModeCommands(environment, flatMap, map, selectedMode) {
  const start = environment?.startTurn;
  const setMode = environment?.setInteractionMode;
  if (setMode?.label !== "environment-data:commands:thread:set-interaction-mode" ||
      typeof setMode.run !== "function" ||
      typeof flatMap !== "function" || typeof map !== "function") return null;

  return hookStartTurn(start, "plan", (request, run, registry) => {
    const input = request?.input;
    // The normal composer sends a title seed and an explicit selected model. Preserve
    // native commands, continuation/plan-approval actions and other callers of startTurn.
    if (!input?.titleSeed || input.message?.role !== "user" || !input.modelSelection?.instanceId ||
        input.message.idleCompaction || input.sourceProposedPlan || input.manualContinuationOfRunId ||
        input.interactionMode !== "default") return run(request);

    const selection = selectedMode(request.environmentId, input.threadId, input.modelSelection.instanceId);
    if (!selection) return run(request);
    const { approval } = selection;
    const approved = approval && !input.bootstrap &&
      (input.message.text === approval.prompt || input.message.text === `Ultrathink:\n${approval.prompt}`);
    const mode = approved ? "default" : selection.mode;

    const next = { ...request, input: { ...input, interactionMode: mode } };
    if (approved) {
      next.input.sourceProposedPlan = { threadId: input.threadId, planId: approval.planId };
    }
    // A launch carries its mode in the native launch RPC. For existing threads the
    // message RPC reads the thread's persisted mode, so wait for the native setter.
    if (input.bootstrap?.createThread || input.bootstrap?.prepareWorktree) {
      return run(next);
    }
    return setMode.run(registry, {
      environmentId: request.environmentId,
      input: { threadId: input.threadId, interactionMode: mode },
    }).pipe(flatMap(() => {
      const send = run(next);
      if (!approved) return send;
      return send.pipe(map((value) => {
        // Keep Plan selected until T3 Code acknowledges the implementation send.
        approval.accept();
        return value;
      }));
    }));
  });
}

const modes = new Map();
const approvals = new Map();
const modeKey = (environmentId, threadId, instanceId) => JSON.stringify([environmentId, threadId, instanceId]);
let hook = null;
let loading = null;
let unsupported = false;
let resync = () => {};
let observeModeWidth;

function currentComposer() {
  const found = composerHandle();
  const props = found && findPropsUp(found.editor, (p) =>
    typeof p.onCompactContext === "function" && "routeThreadRef" in p && "activeThreadId" in p);
  const form = found?.editor.closest(FORM);
  const picker = form?.querySelector(PICKER);
  const context = picker && found.handle.getSendContext?.();
  if (!props?.canOperateThread || !props.activeThreadId || !props.environmentId ||
      !PLAN_PROVIDERS.has(context?.selectedProvider) || typeof context.prompt !== "string" ||
      !context.selectedModelSelection?.instanceId ||
      context.multipleModelSelections?.length > 1) return null;

  return {
    ...found,
    props,
    form,
    context,
    picker,
    key: modeKey(props.environmentId, props.activeThreadId, context.selectedModelSelection.instanceId),
    busy: props.isSendBusy || props.phase === "running" || props.phase === "connecting" ||
      props.activeThreadRuns?.some(({ status }) => ["preparing", "queued", "starting", "running", "waiting"].includes(status)),
  };
}

export function latestActionablePlan(entries = [], runs = [], latestRunId) {
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry.kind === "message" && entry.message.role === "user") return null;
    if (entry.kind !== "proposed-plan") continue;
    const plan = entry.proposedPlan;
    return plan.status === "active" && plan.id && plan.planMarkdown?.trim() &&
      (!latestRunId || latestRunId === plan.runId) &&
      runs.some(({ id, status }) => id === plan.runId && status === "completed") ? plan : null;
  }
  return null;
}

function implementAction(composer) {
  const { props, handle, context, form, key } = composer;
  if (modes.get(key) !== "plan" || approvals.has(key) || composer.busy ||
      props.routeKind !== "server" || props.canResume || props.sendDisabledReason ||
      props.environmentUnavailable || props.editingQueuedAttachments != null ||
      props.pendingUserInputs?.length || props.pendingApprovals?.length ||
      !context.providerAvailable || context.answeringPendingUserInput || context.prompt.trim() ||
      CONTENT_FIELDS.some((field) => context[field]?.length) || handle.hasPendingAttachments?.() ||
      handle.isModelPickerOpen() || form.closest("[inert]") ||
      typeof props.captureDetachedSend !== "function") return null;

  return latestActionablePlan(props.promptHistoryEntries, props.activeThreadRuns,
    props.activeThread?.latestRun?.runId);
}

async function implement(composer, plan) {
  const { key, props, context } = composer;
  const prompt = `PLEASE IMPLEMENT THIS PLAN:\n\n${plan.planMarkdown.trim()}`;
  const approval = {
    prompt,
    planId: plan.id,
    accept() {
      if (approvals.get(key) === approval) modes.set(key, "default");
    },
  };
  approvals.set(key, approval);
  resync();
  try {
    // Use the native send path with an explicit prompt, as the composer does after dictation.
    await props.captureDetachedSend()(undefined, "start", "foreground", undefined, {
      prompt,
      sendContext: { ...context, prompt },
    });
  } catch {
    toast("Could not send the plan for implementation.");
  } finally {
    if (approvals.get(key) === approval) approvals.delete(key);
    resync();
  }
}

function onEnter(event) {
  if (event.key !== "Enter" || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
      event.repeat || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return;
  if (!(event.target instanceof Element) || !event.target.closest(".ProseMirror")) return;
  const composer = currentComposer();
  if (!composer?.editor.contains(event.target)) return;
  const plan = implementAction(composer);
  if (!plan) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  void implement(composer, plan);
}

function syncImplement(composer, modeButton) {
  let button = document.querySelector(IMPLEMENT);
  if (!composer || !implementAction(composer)) {
    button?.remove();
    return;
  }
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.dataset.t3pImplementPlan = "";
    button.ariaLabel = "Implement plan";
    const key = document.createElement("kbd");
    key.setAttribute("aria-hidden", "true");
    key.textContent = "↵";
    const text = document.createElement("span");
    text.textContent = "Implement";
    button.append(svgIcon(["M5 3l15 9-15 9z"]), text, key);
    button.title = "Implement plan · Enter";
    button.setAttribute("aria-keyshortcuts", "Enter");
    button.addEventListener("click", () => {
      const current = currentComposer();
      const plan = current && button.closest(FORM) === current.form && implementAction(current);
      if (plan) void implement(current, plan);
    });
  }
  if (modeButton.previousElementSibling !== button) modeButton.before(button);
}

function render(group, composer) {
  const busy = Boolean(composer.busy || approvals.has(composer.key));
  const active = modes.get(composer.key) ?? "default";
  for (const button of group.children) {
    const selected = button.dataset.mode === active;
    if (button.getAttribute("aria-pressed") !== String(selected)) button.setAttribute("aria-pressed", selected);
    if (button.disabled !== busy) button.disabled = busy;
    const purpose = button.dataset.mode === "plan" ? "Plan before making changes" : "Build with the current instructions";
    const title = busy ? `${button.textContent} mode · Wait for the current turn` : purpose + (selected ? " · Selected" : "");
    if (button.title !== title) button.title = title;
  }
}

function modeControl() {
  const group = document.createElement("div");
  group.dataset.t3pPlanMode = "";
  group.setAttribute("role", "group");
  group.ariaLabel = "Interaction mode";
  for (const [value, label, icon] of [
    ["plan", "Plan", svgIcon(["M9 5h11M9 12h11M9 19h11", "m3 5 1 1 2-2M4 12h.1M4 19h.1"])],
    ["default", "Build", hammerIcon()],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.mode = value;
    button.ariaLabel = label + " mode";
    const text = document.createElement("span");
    text.textContent = label;
    button.append(icon, text);
    button.addEventListener("click", () => {
      const current = currentComposer();
      if (!current || current.busy || approvals.has(current.key) ||
          group.nextElementSibling !== current.picker || (modes.get(current.key) ?? "default") === value) return;
      modes.set(current.key, value);
      render(group, current);
      syncImplement(current, group);
    });
    group.append(button);
  }
  return group;
}

function placeControl(group, picker) {
  observeModeWidth?.disconnect();
  picker.before(group);
  // The composer can be narrow on a wide monitor when a side panel is open.
  const row = group.parentElement;
  const fit = () => {
    group.toggleAttribute("data-condensed", row.clientWidth < 460);
    group.toggleAttribute("data-narrow", row.clientWidth < 320);
  };
  fit();
  if (typeof ResizeObserver !== "undefined") {
    observeModeWidth = new ResizeObserver(fit);
    observeModeWidth.observe(row);
  }
}

export const planMode = {
  id: "plan-mode",
  title: "Plan and Build modes",
  surfaces: ["desktop", "web"],
  init({ resync: schedule }) { resync = schedule; },
  sync() {
    const composer = currentComposer();
    let button = document.querySelector(BUTTON);
    if (!composer || unsupported) {
      observeModeWidth?.disconnect();
      observeModeWidth = null;
      button?.remove();
      syncImplement(null);
      return "idle";
    }
    if (!hook && !loading) {
      const match = rendererAsset();
      if (!match) return "idle";
      const { asset, renderer } = match;
      const pending = Promise.all([
        import(new URL(renderer.commands, asset).href),
        import(new URL(renderer.effect, asset).href),
      ]);
      loading = pending;
      pending.then(([commands, effect]) => {
        if (loading !== pending) return;
        hook = attachPlanModeCommands(commands[renderer.environment], effect[renderer.flatMap], effect[renderer.map], (environmentId, threadId, instanceId) => {
          const key = modeKey(environmentId, threadId, instanceId);
          const mode = modes.get(key);
          return mode && { mode, approval: approvals.get(key) };
        });
        if (hook) window.addEventListener("keydown", onEnter, true);
        unsupported = !hook;
      }).catch(() => {
        if (loading === pending) unsupported = true;
      }).finally(() => {
        if (loading !== pending) return;
        loading = null;
        resync();
      });
    }
    if (!hook) return "idle";
    if (!modes.has(composer.key) && composer.props.routeKind === "server" &&
        composer.props.activeThread?.interactionMode === "plan") {
      modes.set(composer.key, "plan");
    }
    if (!button) button = modeControl();
    render(button, composer);
    if (!button.isConnected || button.nextElementSibling !== composer.picker) placeControl(button, composer.picker);
    syncImplement(composer, button);
    return "ok";
  },
  stop() {
    observeModeWidth?.disconnect();
    observeModeWidth = null;
    loading = null;
    hook?.();
    hook = null;
    unsupported = false;
    modes.clear();
    approvals.clear();
    window.removeEventListener("keydown", onEnter, true);
    syncImplement(null);
    document.querySelectorAll(BUTTON).forEach((button) => button.remove());
  },
};
