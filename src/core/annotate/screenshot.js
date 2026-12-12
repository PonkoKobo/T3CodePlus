import { openAnnotator } from "./editor.js";
import { trapTab } from "../interactions.js";
import { annotateIcon } from "../icons.js";
import { toast } from "../styles.js";

let current;

export function closeScreenshot() {
  current?.();
}

/** Listen only inside the explicitly opened dialog. Never read the system clipboard in the background. */
export function pickScreenshot(trigger, initial) {
  closeScreenshot();
  const overlay = document.createElement("div");
  overlay.className = "t3p-overlay t3p-import";
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", "Annotate screenshot");
  overlay.innerHTML = `<div class="t3p-import-card">
    <div class="t3p-import-zone" tabindex="0">
      <strong>Paste a screenshot</strong>
      <span>Use <kbd class="t3p-key">${/Mac/.test(navigator.platform) ? "⌘" : "Ctrl"}+V</kbd> or drop an image here</span>
    </div>
    <div role="status"></div>
    <input type="file" accept="image/*" hidden>
    <footer><button class="t3p-btn" type="button" data-dismiss>Cancel</button>
    <button class="t3p-btn" data-primary type="button">Open image…</button></footer>
  </div>`;
  const zone = overlay.querySelector(".t3p-import-zone");
  zone.prepend(annotateIcon());
  const file = overlay.querySelector("input");
  const choose = overlay.querySelector("[data-primary]");
  const status = overlay.querySelector("[role=status]");
  let busy = false;
  function close() {
    if (current !== close) return;
    current = undefined;
    overlay.remove();
    if (trigger?.isConnected) trigger.focus({ preventScroll:true });
  }
  current = close;
  async function accept(image) {
    if (busy || current !== close) return;
    if (!image?.type?.startsWith("image/")) {
      status.textContent = "Choose an image file or paste a screenshot.";
      return;
    }
    busy = choose.disabled = true;
    status.textContent = "Opening image…";
    const url = URL.createObjectURL(image);
    try {
      await openAnnotator({ src:url, name:image.name || "Screenshot.png" }, () => {
        if (current !== close) return false;
        close();
        return true;
      }, { loadTimeout:10000, returnTo:trigger });
    } catch { toast("Couldn't open this image."); }
    finally {
      URL.revokeObjectURL(url);
      busy = choose.disabled = false;
      status.textContent = "Couldn’t read this image. Try a PNG or JPEG.";
      file.value = "";
    }
  }
  overlay.querySelector("[data-dismiss]").onclick = close;
  choose.onclick = () => file.click();
  file.onchange = () => void accept(file.files[0]);
  overlay.onpaste = e => {
    e.preventDefault();
    e.stopPropagation();
    void accept([...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith("image/")));
  };
  overlay.ondragover = e => { e.preventDefault(); e.stopPropagation(); zone.dataset.over = ""; };
  overlay.ondragleave = () => { delete zone.dataset.over; };
  overlay.ondrop = e => {
    e.preventDefault();
    e.stopPropagation();
    delete zone.dataset.over;
    void accept(e.dataTransfer?.files[0]);
  };
  overlay.onkeydown = e => {
    e.stopPropagation();
    trapTab(e,overlay);
    if (e.key === "Escape" && !e.isComposing) { e.preventDefault(); close(); }
    if (e.key === "Enter" && e.target === zone) { e.preventDefault(); choose.click(); }
  };
  document.body.append(overlay);
  zone.focus({preventScroll:true});
  if (initial) void accept(initial);
}
