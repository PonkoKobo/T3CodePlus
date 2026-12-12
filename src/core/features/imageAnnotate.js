import { closeScreenshot } from "../annotate/screenshot.js";
import { closeAllAnnotators, openAnnotator } from "../annotate/editor.js";
import { captureVideoFrame } from "../annotate/videoFrame.js";
import { isOtherTextField } from "../effortKeys.js";
import { findPropsUp } from "../react.js";
import { annotateIcon, svgIcon } from "../icons.js";
import { toast } from "../styles.js";

const SHORTCUT = "Shift+A";
const AUTO_OPEN_KEY = "t3p.annotate-on-open";
const AUTO_OPEN_LOAD_TIMEOUT = 2000;
const DIALOG = "[role='dialog']";
const VIDEO = "video[controls]:not([aria-hidden='true'])";
const VIDEO_PLAYER = "[data-t3p-video-player]";
const VIDEO_EVENTS = ["loadeddata", "canplay", "seeking", "seeked", "emptied", "error"];
const HANDOFF = "data-t3p-annotate-handoff";
const isDialogProps = (p) => p.preview && Array.isArray(p.preview.images) && typeof p.onClose === "function";
const isZoomableProps = (p) => typeof p.src === "string" && typeof p.name === "string" && "mimeType" in p;
const isFilePreviewProps = (p) => typeof p.name === "string" && "mimeType" in p && ("file" in p || "asset" in p);
const isInlineVideoProps = (p) => p.actionsSource?.kind === "video" && "videoClassName" in p;
const attempted = new WeakSet();
const videoControls = new Map();
let autoOpen;
let autoOpenObserver;
let latestAttempt = 0;
let resync = () => {};

function autoOpenSettings() {
  const row = document.createElement("label");
  row.className = "t3p-menu-row t3p-menu-suboption";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = autoOpen;
  input.addEventListener("change", () => {
    autoOpen = input.checked;
    try {
      localStorage.setItem(AUTO_OPEN_KEY, String(autoOpen));
    } catch {
      toast("Could not save this setting; it lasts until the app reloads.");
    }
    if (autoOpen) imageAnnotate.sync();
    else stopAutoOpen();
    resync();
  });
  row.append(input, "Open images directly in annotation mode");
  return row;
}

/** Caption bars of open expanded-image dialogs: the live region under the image. */
function captionBars() {
  const bars = [];
  for (const live of document.querySelectorAll(`${DIALOG} span[aria-live='polite'][aria-atomic='true']`)) {
    if (findPropsUp(live, isDialogProps)) bars.push(live.parentElement);
  }
  return bars;
}

function currentImage(bar) {
  const dialog = bar.closest(DIALOG);
  if (dialog?.querySelector(VIDEO)) return null;
  const img = dialog?.querySelector("img");
  if (!img) return null;
  const props = findPropsUp(img, isZoomableProps, 12);
  const src = props?.src ?? img.currentSrc ?? img.src;
  const preview = findPropsUp(bar, isDialogProps)?.preview;
  // Next/Previous can change the displayed image without changing the initial index.
  const position = bar.querySelector("span[aria-live='polite']")?.textContent.match(/\((\d+)\/\d+\)$/);
  const displayed = preview?.images[position ? Number(position[1]) - 1 : preview.index];
  const item = displayed?.src === src ? displayed : preview?.images.find(image => image.src === src);
  return { src, name: props?.name ?? img.alt ?? "image", dialog, edit: item?.edit };
}

async function closeMediaDialog(dialog, preview) {
  // Wait for the native viewer to release its focus trap before focusing the editor.
  preview.onClose();
  for (let i = 0; dialog.isConnected && i < 40; i++) {
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return !dialog.isConnected;
}

function placeFrameButton(video, capture, signal) {
  // Only Chromium exposes its native volume container as a CSS anchor.
  const canDock = CSS.supports("anchor-scope: --t3p-volume") &&
    CSS.supports("selector(video::-webkit-media-controls-mute-button)");
  let bounds;
  function fit() {
    if (!bounds) return;
    // Fit the *expanded* volume slider, playback buttons and both timestamps.
    // A short clip with m:ss timestamps can also fit a smaller camera slot.
    const { width, height } = bounds;
    if (canDock && width >= 440) video.dataset.t3pVideoSlot = "wide";
    else if (canDock && width >= 356 && video.duration < 600) video.dataset.t3pVideoSlot = "compact";
    else delete video.dataset.t3pVideoSlot;
    // A corner button needs 44px above the native 72px controls. On a tiny
    // thumbnail leave playback alone. Shift+A still captures the focused video.
    capture.hidden = !video.hasAttribute("data-t3p-video-slot") && (height < 116 || width < 52);
  }
  const resize = new ResizeObserver(([entry]) => {
    bounds = entry.contentRect;
    fit();
  });
  resize.observe(video);
  video.addEventListener("durationchange", fit, { signal });
  signal.addEventListener("abort", () => {
    resize.disconnect();
    video.removeAttribute("data-t3p-video-slot");
  }, { once: true });

  // Crossing to the sibling button counts as leaving the native player. Pass
  // that movement back once so the controls don't fade under the pointer.
  capture.addEventListener("pointerenter", ({ pointerType, clientX, clientY }) => {
    if (!video.paused && pointerType === "mouse" && video.hasAttribute("data-t3p-video-slot")) {
      video.dispatchEvent(new PointerEvent("pointermove", { pointerType, clientX, clientY }));
    }
  }, { signal });
}

function mountVideoControls(video) {
  const player = video.parentElement;
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const capture = document.createElement("button");
  capture.type = "button";
  capture.className = "t3p-video-capture";
  capture.setAttribute("aria-keyshortcuts", SHORTCUT);
  capture.setAttribute("aria-label", "Capture frame and annotate");
  capture.append(svgIcon(["M5 6h2l2-3h6l2 3h2a3 3 0 0 1 3 3v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a3 3 0 0 1 3-3Z",
    "M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0"]));
  for (const type of ["mousedown", "pointerdown", "click", "dblclick"]) {
    capture.addEventListener(type, e => e.stopPropagation(), { signal });
  }
  placeFrameButton(video, capture, signal);

  let busy = false;
  const canCapture = () => video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
    && !video.seeking && !video.error && video.videoWidth > 0 && video.videoHeight > 0;
  function updateCapture() {
    capture.disabled = busy || !canCapture();
    capture.setAttribute("aria-busy", String(busy));
    capture.title = busy ? "Capturing frame…" : capture.disabled
      ? "Play the video or wait for the current frame to load"
      : `Capture frame and annotate (${SHORTCUT})`;
  }
  for (const event of VIDEO_EVENTS) video.addEventListener(event, updateCapture, { signal });
  // Chromium's native fullscreen button can retain focus inside the media
  // controls and swallow keystrokes before they reach the window shortcut.
  video.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement === video) video.focus({ preventScroll: true });
  }, { signal });
  updateCapture();
  capture.addEventListener("click", async () => {
    if (signal.aborted || busy || !canCapture() || document.querySelector(".t3p-overlay")) return;
    video.pause();
    const time = video.currentTime;
    const source = video.currentSrc;
    const dialog = video.closest(DIALOG);
    const attempt = ++latestAttempt;
    const stillCurrent = () => !signal.aborted && attempt === latestAttempt && video.isConnected
      && video.currentSrc === source && video.currentTime === time && video.paused && !video.seeking;
    busy = true;
    updateCapture();
    let url;
    try {
      const frame = await captureVideoFrame(video, time, signal);
      if (!stillCurrent()) return;
      const stem = (video.getAttribute("aria-label") || "Video").replace(/\.[^./\\]+$/, "");
      const seconds = time.toFixed(3);
      url = URL.createObjectURL(frame);
      await openAnnotator({ src: url, name: `${stem} at ${seconds}s.png` }, async () => {
        if (!stillCurrent() || document.querySelector(".t3p-overlay")) return false;
        if (document.fullscreenElement?.contains(video)) await document.exitFullscreen();
        if (!stillCurrent()) return false;
        const preview = dialog && findPropsUp(video, isDialogProps);
        return !preview || (await closeMediaDialog(dialog, preview) && attempt === latestAttempt);
      }, { loadTimeout: AUTO_OPEN_LOAD_TIMEOUT });
    } catch {
      if (stillCurrent()) toast("Couldn't capture this video frame.");
    } finally {
      if (url) URL.revokeObjectURL(url);
      busy = false;
      updateCapture();
    }
  }, { signal });

  player.dataset.t3pVideoPlayer = "";
  player.append(capture);
  return {
    capture,
    dispose() {
      lifetime.abort();
      capture.remove();
      delete player.dataset.t3pVideoPlayer;
    },
  };
}

function syncVideoControls() {
  const players = new Set([...document.querySelectorAll(VIDEO)].filter((video) =>
    (video.closest(DIALOG) && findPropsUp(video, isDialogProps)) ||
    findPropsUp(video, isFilePreviewProps) ||
    findPropsUp(video, isInlineVideoProps)));
  for (const [video, controls] of videoControls) {
    if (players.has(video) && controls.capture.parentElement === video.parentElement) continue;
    controls.dispose();
    videoControls.delete(video);
  }
  for (const video of players) {
    if (!videoControls.has(video)) videoControls.set(video, mountVideoControls(video));
  }
  return players.size > 0;
}

function onKeyDown(event) {
  if (event.defaultPrevented || event.repeat || event.isComposing) return;
  if (!event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.key.toLowerCase() !== "a") return;
  if (isOtherTextField(event.target) || document.querySelector(".t3p-overlay")) return;
  const scope = event.target?.closest?.(DIALOG) ?? document;
  const fullscreen = document.fullscreenElement;
  const player = event.target?.closest?.(VIDEO_PLAYER);
  const video = fullscreen?.matches(VIDEO) ? fullscreen
    : (fullscreen ?? player ?? (scope !== document ? scope : null))?.querySelector(VIDEO);
  const button = videoControls.get(video)?.capture ?? scope.querySelector("[data-t3p-annotate]");
  if (!button || button.disabled) return;
  event.preventDefault();
  event.stopPropagation();
  button.click();
}

function observeAutoOpen() {
  if (!autoOpen || autoOpenObserver) return;
  // The general Plus scan is debounced. Handle new previews before the browser can paint them.
  autoOpenObserver = new MutationObserver((records) => {
    if (records.some(({ target, addedNodes }) => addedNodes.length && (
      target.closest(DIALOG) || [...addedNodes].some((node) =>
        node.nodeType === 1 && (node.matches(DIALOG) || node.querySelector(DIALOG)))
    ))) imageAnnotate.sync();
  });
  autoOpenObserver.observe(document.body, { childList: true, subtree: true });
}

function stopAutoOpen() {
  autoOpenObserver?.disconnect();
  autoOpenObserver = undefined;
  document.querySelectorAll(`[${HANDOFF}]`).forEach((dialog) => dialog.removeAttribute(HANDOFF));
}

async function annotate(bar, button, automatic = false) {
  const image = currentImage(bar);
  if (!image?.src || !findPropsUp(bar, isDialogProps)) return;
  const attempt = ++latestAttempt;
  const { dialog } = image;
  if (automatic) dialog.setAttribute(HANDOFF, "");
  button.disabled = true;
  try {
    await openAnnotator(image, async () => {
      // Keep the preview open if loading failed or the user moved to another image.
      if (attempt !== latestAttempt || (automatic && !dialog.hasAttribute(HANDOFF))
        || !bar.isConnected || currentImage(bar)?.src !== image.src) return false;
      const preview = findPropsUp(bar, isDialogProps);
      if (!preview) return false;
      return await closeMediaDialog(dialog, preview) && attempt === latestAttempt && (!automatic || autoOpen);
    }, { loadTimeout: automatic ? AUTO_OPEN_LOAD_TIMEOUT : undefined });
  } finally {
    if (automatic) dialog.removeAttribute(HANDOFF);
    button.disabled = false;
  }
}

export const imageAnnotate = {
  id: "image-annotate",
  title: "Annotate images and video frames",
  surfaces: ["web", "desktop"],
  init(context) {
    resync = context.resync;
    try {
      autoOpen = localStorage.getItem(AUTO_OPEN_KEY) === "true";
    } catch {
      autoOpen = false;
    }
  },
  settings: autoOpenSettings,
  sync() {
    observeAutoOpen();
    const hasVideo = syncVideoControls();
    const bars = captionBars();
    // Registering the same listener on subsequent syncs is idempotent.
    if (bars.length || hasVideo) window.addEventListener("keydown", onKeyDown, true);
    else window.removeEventListener("keydown", onKeyDown, true);
    for (const bar of bars) {
      const image = currentImage(bar);
      let button = bar.querySelector("[data-t3p-annotate]");
      if (!image?.src) {
        button?.remove();
        continue;
      }
      if (!button) {
        const control = document.createElement("button");
        control.type = "button";
        control.className = "t3p-btn t3p-media-btn";
        control.dataset.t3pAnnotate = "";
        control.title = `Comment on this image and add it to your draft (${SHORTCUT})`;
        control.setAttribute("aria-keyshortcuts", SHORTCUT);
        const label = document.createElement("span");
        label.textContent = "Annotate";
        const key = document.createElement("kbd");
        key.setAttribute("aria-hidden", "true");
        key.textContent = SHORTCUT;
        control.append(annotateIcon(), label, key);
        control.addEventListener("click", e => {
          e.stopPropagation();
          void annotate(bar, control);
        });
        bar.append(control);
        button = control;
      }
      if (autoOpen && !button.disabled && !attempted.has(image.dialog) && !document.querySelector(".t3p-overlay")) {
        attempted.add(image.dialog);
        void annotate(bar, button, true);
      }
    }
    return bars.length > 0 || hasVideo ? "ok" : "idle";
  },
  stop() {
    stopAutoOpen();
    window.removeEventListener("keydown", onKeyDown, true);
    closeScreenshot();
    closeAllAnnotators();
    for (const controls of videoControls.values()) controls.dispose();
    videoControls.clear();
    document.querySelectorAll("[data-t3p-annotate]").forEach((button) => button.remove());
  },
};
