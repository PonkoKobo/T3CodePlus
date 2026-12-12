export function normalizeHex(value) {
  const raw = value.trim().replace(/^#/, "").toLowerCase();
  if (!/^(?:[a-f0-9]{3}|[a-f0-9]{6})$/.test(raw)) return null;
  return "#" + (raw.length === 3 ? [...raw].map(c => c + c).join("") : raw);
}

export function badgeTextColor(hex) {
  const rgb = normalizeHex(hex)?.slice(1).match(/../g);
  if (!rgb) return "#fff";
  const [r,g,b] = rgb.map(part => {
    const channel = parseInt(part, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return r * .2126 + g * .7152 + b * .0722 > .179 ? "#090909" : "#fff";
}

export function wheelPixels(event, size) {
  return event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? size : 1);
}

// Clamp the translation once for the whole shape so dragging to the edge doesn't squash it.
export function translated(mark, delta, width, height, margin, badge) {
  const numbered = mark.tool !== "pen";
  const offset = mark.tool === "pin" ? 0 : badge * 0.9;
  const size = badge + Math.max(1, badge / 7) / 2;
  let minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = Infinity;
  for (const [index, point] of mark.points.entries()) {
    const before = index === 0 && numbered ? size + offset : 0;
    const after = index === 0 && numbered ? size - offset : 0;
    minX = Math.max(minX, -margin + before - point.x);
    maxX = Math.min(maxX, width + margin - after - point.x);
    minY = Math.max(minY, -margin + before - point.y);
    maxY = Math.min(maxY, height + margin - after - point.y);
  }
  const dx = Math.max(minX, Math.min(maxX, delta.x));
  const dy = Math.max(minY, Math.min(maxY, delta.y));
  if (!dx && !dy) return mark;
  return { ...mark, points: mark.points.map(({x,y}) => ({ x:x + dx, y:y + dy })) };
}

export function onStroke(mark, point, tolerance) {
  const [a,b] = mark.points;
  if (mark.tool === "pin" || !b) return false;
  if (mark.tool === "box") {
    const x = Math.min(a.x,b.x), y = Math.min(a.y,b.y);
    const w = Math.abs(a.x-b.x), h = Math.abs(a.y-b.y);
    return point.x >= x-tolerance && point.x <= x+w+tolerance && point.y >= y-tolerance && point.y <= y+h+tolerance &&
      Math.min(Math.abs(point.x-x), Math.abs(point.x-x-w), Math.abs(point.y-y), Math.abs(point.y-y-h)) <= tolerance;
  }
  for (let i = 1; i < mark.points.length; i++) {
    const start = mark.points[i-1], end = mark.points[i];
    const vx = end.x-start.x, vy = end.y-start.y;
    const x = point.x-start.x, y = point.y-start.y;
    const t = Math.max(0, Math.min(1, (x*vx + y*vy) / (vx*vx + vy*vy || 1)));
    if ((x-t*vx)**2 + (y-t*vy)**2 <= tolerance**2) return true;
  }
  return false;
}
