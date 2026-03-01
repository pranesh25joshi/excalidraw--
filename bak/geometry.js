import { getElementBounds } from './elements.js';

export function hitTest(element, x, y) {
  const { type } = element;
  const bounds = getElementBounds(element);
  const { x: bx, y: by, width: bw, height: bh } = bounds;
  const pad = 8;

  if (type === 'freedraw') {
    for (const [px, py] of element.points) {
      const wx = element.x + px;
      const wy = element.y + py;
      if (Math.hypot(wx - x, wy - y) < 8) return true;
    }
    return false;
  }

  if (type === 'line' || type === 'arrow') {
    if (element.points.length < 2) return false;
    const [p0, p1] = element.points;
    const x1 = element.x + p0[0];
    const y1 = element.y + p0[1];
    const x2 = element.x + p1[0];
    const y2 = element.y + p1[1];
    return distToSegment(x, y, x1, y1, x2, y2) < 8;
  }

  if (type === 'text') {
    return x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bh + pad;
  }

  const filled = element.fillColor && element.fillColor !== 'transparent';
  if (filled) {
    if (type === 'ellipse') {
      const cx = bx + bw / 2;
      const cy = by + bh / 2;
      const rx = bw / 2, ry = bh / 2;
      return ((x - cx) ** 2 / rx ** 2 + (y - cy) ** 2 / ry ** 2) <= 1;
    }
    if (type === 'diamond') {
      const cx = bx + bw / 2, cy = by + bh / 2;
      return Math.abs(x - cx) / (bw / 2) + Math.abs(y - cy) / (bh / 2) <= 1;
    }
    return x >= bx && x <= bx + bw && y >= by && y <= by + bh;
  }

  // Stroke-only: hit on border
  if (type === 'ellipse') {
    const cx = bx + bw / 2, cy = by + bh / 2;
    const rx = bw / 2, ry = bh / 2;
    const d = Math.abs(((x - cx) ** 2 / rx ** 2 + (y - cy) ** 2 / ry ** 2) - 1);
    return d < 0.15;
  }
  if (type === 'diamond') {
    const cx = bx + bw / 2, cy = by + bh / 2;
    const dv = Math.abs(Math.abs(x - cx) / (bw / 2) + Math.abs(y - cy) / (bh / 2) - 1);
    return dv < 0.15;
  }
  // Rectangle border
  const onLeft   = x >= bx - pad && x <= bx + pad && y >= by && y <= by + bh;
  const onRight  = x >= bx + bw - pad && x <= bx + bw + pad && y >= by && y <= by + bh;
  const onTop    = y >= by - pad && y <= by + pad && x >= bx && x <= bx + bw;
  const onBottom = y >= by + bh - pad && y <= by + bh + pad && x >= bx && x <= bx + bw;
  return onLeft || onRight || onTop || onBottom;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px-x1)*dx + (py-y1)*dy) / (dx*dx + dy*dy)));
  return Math.hypot(px - (x1 + t*dx), py - (y1 + t*dy));
}

export function getElementsInRect(elements, rx, ry, rw, rh) {
  const x1 = Math.min(rx, rx + rw);
  const y1 = Math.min(ry, ry + rh);
  const x2 = Math.max(rx, rx + rw);
  const y2 = Math.max(ry, ry + rh);
  return elements.filter(el => {
    const b = getElementBounds(el);
    return b.x >= x1 && b.y >= y1 && b.x + b.width <= x2 && b.y + b.height <= y2;
  });
}

export function hitTestHandle(handles, x, y) {
  for (const h of handles) {
    if (x >= h.x && x <= h.x + 8 && y >= h.y && y <= h.y + 8) return h.id;
  }
  return null;
}

export function getMultiSelectBounds(elements, ids) {
  const selected = elements.filter(e => ids.includes(e.id));
  if (!selected.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of selected) {
    const b = getElementBounds(el);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
