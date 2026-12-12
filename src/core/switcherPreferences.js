// Presentation stays on this device. Only favorite and pinned-project order are shared.
export const layouts = { wheel: "Wheel", vertical: "Vertical", horizontal: "Horizontal" };
export const defaultLayouts = { models: "wheel", projects: "vertical", effort: "vertical" };
const temporary = new Map();

export function layoutKey(kind) {
  return `t3p.switcher-layout.${kind}`;
}

function readPreference(key) {
  if (temporary.has(key)) return temporary.get(key);
  try { return localStorage.getItem(key); } catch { return null; }
}

export function switcherLayout(kind) {
  const value = readPreference(layoutKey(kind));
  return Object.hasOwn(layouts, value) ? value : defaultLayouts[kind];
}

export const directionKey = "t3p.effort-direction";
export const effortDirection = () => readPreference(directionKey) === "down" ? "down" : "up";

export function savePreference(key, value) {
  try {
    localStorage.setItem(key, value);
    temporary.delete(key);
    return true;
  } catch {
    temporary.set(key, value);
    return false;
  }
}
