// Pure helpers for the context budget guard: how many tokens a chat may hold before Plus asks
// to compact ahead of the next send.

export const BUDGET_KEY = "t3p.context-budget";
export const DEFAULT_BUDGET = 200_000;
export const MIN_BUDGET = 20_000;
export const MAX_BUDGET = 2_000_000;
// Without a per-model budget, stay this far under the model's window and its native auto-compact,
// so the guard asks between tasks before the provider compacts in the middle of one.
export const WINDOW_SHARE = 0.75;
export const AUTO_COMPACT_SHARE = 0.9;
// After "Send anyway", ask again in that thread only once it has grown by this much.
export const SNOOZE_GROWTH = 50_000;

/** A whole token count within range, or null for anything unusable. Accepts "150k" and "1.2m". */
export function clampBudget(value) {
  let n = value;
  if (typeof value === "string") {
    const match = /^\s*(\d+(?:\.\d+)?)\s*([km]?)\s*$/i.exec(value.replaceAll(",", "").replaceAll("_", ""));
    if (!match) return null;
    n = Number(match[1]) * ({ k: 1_000, m: 1_000_000 }[match[2].toLowerCase()] ?? 1);
  }
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return Math.min(MAX_BUDGET, Math.max(MIN_BUDGET, Math.round(n)));
}

/** Stored budgets: { default, models: { [model]: tokens }, threads: { [threadKey]: tokens } }; drops anything malformed. */
export function parseBudgets(json) {
  let value = null;
  try {
    value = JSON.parse(json ?? "null");
  } catch {
    // Fall through to the defaults.
  }
  const budgets = { default: DEFAULT_BUDGET, models: {}, threads: {} };
  if (!value || typeof value !== "object" || Array.isArray(value)) return budgets;
  budgets.default = clampBudget(value.default) ?? DEFAULT_BUDGET;
  for (const field of ["models", "threads"]) {
    const entries = value[field];
    if (!entries || typeof entries !== "object" || Array.isArray(entries)) continue;
    for (const [key, tokens] of Object.entries(entries)) {
      const budget = clampBudget(tokens);
      if (key && budget !== null) budgets[field][key] = budget;
    }
  }
  return budgets;
}

const positive = (n) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null);

/**
 * The budget for one chat. A budget set for this very thread wins, then a per-model one; both are used
 * as set (never above the window). The default
 * is also kept under WINDOW_SHARE of the window and AUTO_COMPACT_SHARE of the native auto-compact
 * point, so one default works for small and large windows alike.
 */
export function effectiveBudget(budgets, { model, thread, maxTokens, autoCompactThreshold } = {}) {
  const max = positive(maxTokens);
  const mine = thread ? budgets.threads?.[thread] : undefined;
  if (mine !== undefined) return { budget: max ? Math.min(mine, max) : mine, source: "thread" };
  const own = model ? budgets.models[model] : undefined;
  if (own !== undefined) return { budget: max ? Math.min(own, max) : own, source: "model" };
  let budget = budgets.default;
  let source = "default";
  if (max && max * WINDOW_SHARE < budget) {
    budget = Math.round(max * WINDOW_SHARE);
    source = "window";
  }
  const auto = positive(autoCompactThreshold);
  if (auto && (!max || auto < max) && auto * AUTO_COMPACT_SHARE < budget) {
    budget = Math.round(auto * AUTO_COMPACT_SHARE);
    source = "auto-compact";
  }
  return { budget, source };
}

/** True when a send should first ask to compact: over budget and not snoozed at a nearby size. */
export function overBudget(usedTokens, budget, snoozedAt = null) {
  const used = positive(usedTokens);
  if (!used || !positive(budget) || used < budget) return false;
  return snoozedAt === null || used >= snoozedAt + SNOOZE_GROWTH;
}

/** "200k", "1.2M", "950" — short token counts for labels. */
export function formatTokens(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "?";
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(Math.round(n));
}

/** Prompts the guard leaves alone: empty sends and slash commands such as /compact itself. */
export function guardsPrompt(prompt) {
  const text = typeof prompt === "string" ? prompt.trim() : "";
  return text !== "" && !text.startsWith("/");
}

/**
 * Whether T3 sends on this Enter, mirroring its composer rule: Shift/Alt+Enter never sends, and the
 * "mod-enter" send shortcuts need Ctrl/Cmd (always, or only for multi-line prompts).
 */
export function sendsOnEnter(event, prompt, sendShortcut = "enter") {
  if (!event || event.key !== "Enter" || event.isComposing || event.keyCode === 229 || event.repeat ||
      event.shiftKey || event.altKey) return false;
  const mod = Boolean(event.ctrlKey || event.metaKey);
  if (event.code === "" && !mod) return false;
  const text = typeof prompt === "string" ? prompt : "";
  const needsMod = sendShortcut === "mod-enter" || (sendShortcut === "mod-enter-multiline" && /[\r\n]/.test(text));
  return mod || !needsMod;
}
