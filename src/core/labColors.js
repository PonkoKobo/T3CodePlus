// Match the underlying model before its gateway. A Claude model routed by OpenRouter
// should look like the same model routed directly. Unknown names get a stable accent.
const families = [
  ["Claude", /anthropic|claude|\b(?:haiku|sonnet|opus)\b/i, 23, 83],
  ["Gemini", /gemini|google|gemma/i, 216, 89],
  ["DeepSeek", /deepseek/i, 241, 82],
  ["Qwen", /qwen|alibaba/i, 268, 72],
  ["Grok", /\bgrok|\bxai\b|x\.ai/i, 204, 25],
  ["Mistral", /mistral|codestral|ministral|devstral/i, 41, 93],
  ["Kimi", /\bkimi|moonshot/i, 191, 83],
  ["Z.ai", /\bglm|z\.ai|zhipu/i, 338, 75],
  ["Meta", /\bllama|\bmeta\b/i, 199, 86],
  ["OpenAI", /openai|\bgpt[-\s\d]|codex|\bo[134](?:\b|-)/i, 166, 75],
];

export function labFor({name="", slug="", provider=""} = {}) {
  const model = name + " " + slug;
  const match = families.find(([,re]) => re.test(model)) ?? families.find(([,re]) => re.test(provider));
  if (match) return { label:match[0], hue:match[2], saturation:match[3] };
  const label = provider || "Model";
  let hash = 0;
  for (const ch of label.toLowerCase()) hash = (Math.imul(31,hash) + ch.charCodeAt(0)) >>> 0;
  return { label, hue:hash % 360, saturation:provider ? 54 : 12 };
}

// Shade only familiar tier names. Version numbers and a user's favorite order aren't rankings.
export function modelTone({name="", slug=""}) {
  const id = name + " " + slug;
  if (/\b(?:nano|haiku|lite|tiny)\b/i.test(id)) return 0;
  if (/\b(?:mini|flash|small|fast)\b/i.test(id)) return .24;
  if (/\b(?:opus|max|ultra|large)\b/i.test(id)) return 1;
  if (/\b(?:pro|plus)\b/i.test(id)) return .8;
  return .5;
}

export const effortTone = (i,count) => count <= 1 ? .5 : Math.max(0,Math.min(1,i/(count-1)));

export function accent(element, lab, tone) {
  const { hue, saturation } = lab;
  const shade = (lightness) => `hsl(${hue} ${saturation}% ${lightness}%)`;
  const ink = `light-dark(${shade(65 - Math.round(tone*27))}, ${shade(80 - Math.round(tone*28))})`;
  const edge = `light-dark(${shade(37)}, ${shade(68)})`;
  element.dataset.lab = lab.label;
  element.style.setProperty("--lab-shade",ink);
  element.style.setProperty("--lab-edge",edge);
  element.style.setProperty("--lab-strength", Math.round(9 + tone*9)+"%");
}

export function accentModel(element, model) {
  accent(element,labFor(model),modelTone(model));
}
