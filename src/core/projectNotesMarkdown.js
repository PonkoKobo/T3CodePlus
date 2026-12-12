import { Marked } from "marked";

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => entities[char]);

function parseUrl(href) {
  try { return new URL(href); } catch { return null; }
}

const markdown = new Marked({
  breaks: true,
  walkTokens(token) {
    // Text inside a raw HTML block can be marked as already escaped.
    if (token.escaped) token.escaped = false;
  },
  renderer: {
    html({ text }) {
      return escapeHtml(text);
    },
    image({ text }) {
      // Showing saved notes should not contact the hosts in pasted image URLs.
      return escapeHtml(text);
    },
    link({ href, title, text, tokens, autolink }) {
      const label = autolink ? escapeHtml(text) : this.parser.parseInline(tokens);
      const url = parseUrl(href);
      if (url?.protocol === "file:") {
        const address = escapeHtml(url.href);
        return `<button type="button" data-t3p-note-file="${address}" title="Copy file link: ${address}">${label}</button>`;
      }
      if (!url || !["https:", "http:", "mailto:"].includes(url.protocol)) return label;
      const tooltip = title ? ` title="${escapeHtml(title)}"` : "";
      return `<a href="${escapeHtml(url.href)}" target="_blank" rel="noopener noreferrer"${tooltip}>${label}</a>`;
    },
  },
});

export function renderNotesMarkdown(text) {
  return markdown.parse(text);
}
