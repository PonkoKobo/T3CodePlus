// Use the nearest row centre. The last row must be reachable even when the dragged row is clamped.
export function nearestRow(boxes, y) {
  let best = -1, distance = Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const d = Math.abs(boxes[i].top + boxes[i].height / 2 - y);
    if (d < distance) { distance = d; best = i; }
  }
  return best;
}

let cancelCurrent;
export function cancelRowDrag() {
  cancelCurrent?.();
}

// Preview with transforms only. Moving React's rows would drop pointer capture.
export function dragRows(event, rows, row, attribute, finish) {
  if (event.button || !event.isPrimary || rows.length < 2 || !rows.includes(row)) return false;
  event.preventDefault();
  event.stopPropagation();
  cancelRowDrag();
  const from = rows.indexOf(row);
  const grip = event.currentTarget;
  const boxes = rows.map(item => item.getBoundingClientRect());
  const start = boxes[from];
  const initialY = event.clientY;
  const pointer = event.pointerId;
  let scroller = row.parentElement;
  while (scroller && scroller !== document.body && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) {
    scroller = scroller.parentElement;
  }
  if (scroller === document.body) scroller = null;
  const initialScroll = scroller?.scrollTop ?? 0;
  let y = initialY, target = from, frame = 0;
  const lifetime = new AbortController();
  const options = { capture:true, signal:lifetime.signal };

  function render() {
    cancelAnimationFrame(frame);
    if (!row.isConnected) return end(false);
    if (scroller) {
      const b = scroller.getBoundingClientRect();
      const direction = y < b.top + 20 ? -1 : y > b.bottom - 20 ? 1 : 0;
      const before = scroller.scrollTop;
      if (direction) scroller.scrollTop += 7 * direction;
      if (before !== scroller.scrollTop) frame = requestAnimationFrame(render);
    }
    const dy = Math.max(boxes[0].top - start.top, Math.min(boxes.at(-1).top - start.top,
      y - initialY + (scroller?.scrollTop ?? 0) - initialScroll));
    row.style.transform = `translateY(${dy}px)`;
    target = nearestRow(boxes,start.top + start.height/2 + dy);
    rows.forEach((other,i) => {
      if (other === row) return;
      const shift = i > from && i <= target ? boxes[i-1].top - boxes[i].top
        : i < from && i >= target ? boxes[i+1].top - boxes[i].top : 0;
      other.style.transform = shift ? `translateY(${shift}px)` : "";
    });
  }
  function end(commit) {
    if (lifetime.signal.aborted) return;
    lifetime.abort();
    cancelAnimationFrame(frame);
    cancelCurrent = null;
    row.removeAttribute(attribute);
    for (const item of rows) item.style.transform = "";
    if (grip.hasPointerCapture(pointer)) grip.releasePointerCapture(pointer);
    finish(commit && from !== target && rows.every(r => r.isConnected) ? target : null);
  }
  cancelCurrent = () => end(false);
  row.setAttribute(attribute,"");
  try { grip.setPointerCapture(pointer); } catch { /* Window listeners still follow the pointer. */ }
  window.addEventListener("pointermove", e => {
    if (e.pointerId !== pointer) return;
    y = e.clientY;
    e.preventDefault();
    render();
  }, options);
  window.addEventListener("pointerup", e => {
    if (e.pointerId === pointer) end(e.button === 0);
  }, options);
  for (const type of ["pointercancel","lostpointercapture"]) {
    window.addEventListener(type, e => { if (e.pointerId === pointer) end(false); }, options);
  }
  window.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    end(false);
  }, options);
  window.addEventListener("blur", cancelCurrent, options);
  return true;
}
