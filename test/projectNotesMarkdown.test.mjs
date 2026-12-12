import assert from "node:assert/strict";
import test from "node:test";
import { renderNotesMarkdown } from "../src/core/projectNotesMarkdown.js";

test("pasted project lists show Markdown formatting and compact file labels", () => {
  const html = renderNotesMarkdown([
    "# Projects",
    "",
    "- **[Project A](file:///C:/Work/Project%20A/README.md)** — *Draft* with `inline code`.",
    "- [Website](https://example.test/?a=1&b=2)",
    "",
    "First line",
    "Second line",
  ].join("\n"));

  assert.match(html, /<h1>Projects<\/h1>/);
  assert.match(html, /<ul>\s*<li><strong><button [^>]*data-t3p-note-file="file:\/\/\/C:\/Work\/Project%20A\/README.md"[^>]*>Project A<\/button><\/strong>/);
  assert.match(html, /<em>Draft<\/em> with <code>inline code<\/code>/);
  assert.match(html, /<a href="https:\/\/example.test\/\?a=1&amp;b=2" [^>]*>Website<\/a>/);
  assert.match(html, /First line<br>Second line/);
});

test("pasted HTML, unsafe destinations and image URLs stay inert", () => {
  const html = renderNotesMarkdown([
    '<img src="https://example.test/image.png" onerror="run()">',
    "",
    "Inline <code><script>run()</script></code> and [script](javascript:run())",
    "",
    "![Image caption](https://example.test/image.png)",
    '["quote"](https://example.test/&quot; "a \'title\'")',
  ].join("\n"));

  assert.doesNotMatch(html, /<(?:img|script)\b|href="javascript:/i);
  assert.match(html, /&lt;img /);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /Image caption/);
  assert.match(html, /href="https:\/\/example.test\/&amp;quot;"/);
});
