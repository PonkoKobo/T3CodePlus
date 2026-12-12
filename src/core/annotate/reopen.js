const STORE = "annotations";

// Match the visible pixels, since a paste can re-encode the PNG or give it a new name.
async function imageKey(image) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const digest = await crypto.subtle.digest("SHA-256", pixels);
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${width}x${height}:${hex}`;
}

async function accessStore(mode, operation) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open("t3p-editable-images", 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = operation(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function readEditableAnnotation(image, draftId) {
  const key = await imageKey(image);
  if (draftId) {
    const entry = await accessStore("readonly", store => store.get("draft:" + draftId));
    if (entry) return entry.key === key ? entry.annotation : undefined;
  }
  const entry = await accessStore("readonly", (store) => store.get(key));
  // Identical pixels can have different written notes in different drafts.
  if (draftId && entry?.draftId && entry.draftId !== draftId) return;
  return entry;
}

export async function saveEditableAnnotation(image, annotation, draftId) {
  const key = await imageKey(image);
  await accessStore("readwrite", store => {
    // Do not associate an unmarked original with draft-only written notes.
    const general = annotation.shapes.length ? store.put({ ...annotation, draftId }, key) : null;
    return draftId ? store.put({ key, annotation }, "draft:" + draftId) : general;
  });
}
