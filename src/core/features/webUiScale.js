import { toast } from "../styles.js";

const STORAGE_KEY = "t3p.web-ui-scale";
const FONT_SIZE = "--t3p-web-font-size";
const CONTROL_SPACING = "--t3p-web-control-spacing";
const DEFAULT = 100;
const MIN = 50;
const MAX = 300;
const STEP = 5;
const PRESETS = [50, 100, 150, 200, 300];

function readScale() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (saved >= MIN && saved <= MAX && saved % STEP === 0) return saved;
  } catch {}
  return DEFAULT;
}

export function createWebUiScale() {
  const root = document.documentElement;
  let scale = readScale();
  let defaultFontSize;

  function clearScale() {
    root.style.removeProperty(FONT_SIZE);
    root.style.removeProperty(CONTROL_SPACING);
  }

  // T3 uses rem for text and control spacing. Keep viewport-sized containers and pointer coordinates intact.
  function apply() {
    if (scale === DEFAULT) {
      clearScale();
      defaultFontSize = undefined;
      return;
    }
    defaultFontSize ??= parseFloat(getComputedStyle(root).fontSize);
    // T3's typography settings set the base interface size inline in pixels.
    const nativeSize = root.style.fontSize;
    const base = nativeSize.endsWith("px") ? parseFloat(nativeSize) : defaultFontSize;
    const size = `${base * scale / 100}px`;
    if (root.style.getPropertyValue(FONT_SIZE) !== size) root.style.setProperty(FONT_SIZE, size);
    // Extreme text sizes must leave room for the composer and header actions.
    const spacing = `${base * Math.min(1.25, Math.max(0.875, scale / 100)) / 4}px`;
    if (root.style.getPropertyValue(CONTROL_SPACING) !== spacing) root.style.setProperty(CONTROL_SPACING, spacing);
  }
  const observer = new MutationObserver(() => {
    if (scale !== DEFAULT) apply();
  });
  observer.observe(root, { attributes: true, attributeFilter: ["style"] });
  if (scale !== DEFAULT) apply();

  return {
    control(reposition) {
      const row = document.createElement("div");
      row.className = "t3p-web-ui-scale";
      const label = document.createElement("label");
      label.htmlFor = "t3p-web-ui-scale";
      label.textContent = "UI size";
      const input = document.createElement("input");
      input.id = label.htmlFor;
      input.type = "range";
      input.min = MIN;
      input.max = MAX;
      input.step = STEP;
      const value = document.createElement("span");
      value.setAttribute("aria-hidden", "true");
      const reset = document.createElement("button");
      reset.className = "t3p-btn";
      reset.type = "button";
      reset.textContent = "Reset";
      reset.setAttribute("aria-label", "Reset UI size to 100%");
      const presets = document.createElement("div");
      presets.className = "t3p-web-ui-presets";
      presets.setAttribute("role", "group");
      presets.setAttribute("aria-label", "UI size presets");
      const presetButtons = PRESETS.map((size) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "t3p-btn";
        button.textContent = `${size}%`;
        button.addEventListener("click", () => {
          setScale(size);
          save();
        });
        presets.append(button);
        return button;
      });

      function updateControl() {
        input.value = scale;
        value.textContent = `${scale}%`;
        input.setAttribute("aria-valuetext", value.textContent);
        presetButtons.forEach((button, index) => button.setAttribute("aria-pressed", String(scale === PRESETS[index])));
      }

      function save() {
        try {
          if (scale === DEFAULT) localStorage.removeItem(STORAGE_KEY);
          else localStorage.setItem(STORAGE_KEY, String(scale));
        } catch {
          toast("Could not save UI size. It lasts until the page reloads.");
        }
      }

      function setScale(size) {
        scale = size;
        apply();
        updateControl();
        reposition();
      }

      input.addEventListener("input", () => setScale(input.valueAsNumber));
      input.addEventListener("change", save);
      reset.addEventListener("click", () => {
        setScale(DEFAULT);
        save();
      });
      updateControl();
      row.append(label, input, value, reset, presets);
      return row;
    },
    stop() {
      observer.disconnect();
      clearScale();
    },
  };
}
