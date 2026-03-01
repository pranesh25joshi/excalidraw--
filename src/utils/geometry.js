import { getElementBounds } from './elements.js';

export function hitTest(element, x, y) {
  if (element.locked) return false; // locked elements can't be hit in normal mode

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

  if (type === 'image') {
    return x >= bx && x <= bx + bw && y >= by && y <= by + bh;
  }

  // For selection purposes, allow clicking anywhere inside the shape's bounding area
  if (type === 'ellipse') {
    const cx = bx + bw / 2;
    const cy = by + bh / 2;
    const rx = bw / 2 + pad, ry = bh / 2 + pad;
    return ((x - cx) ** 2 / rx ** 2 + (y - cy) ** 2 / ry ** 2) <= 1;
  }
  if (type === 'diamond') {
    const cx = bx + bw / 2, cy = by + bh / 2;
    return Math.abs(x - cx) / (bw / 2 + pad) + Math.abs(y - cy) / (bh / 2 + pad) <= 1;
  }
  // Rectangle — anywhere inside bounds (with padding)
  return x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bh + pad;
}

// Same as hitTest but includes locked elements
export function hitTestAll(element, x, y) {
  const { type } = element;
  const bounds = getElementBounds(element);
  const { x: bx, y: by, width: bw, height: bh } = bounds;
  const pad = 8;

  if (type === 'freedraw') {
    for (const [px, py] of element.points) {
      if (Math.hypot(element.x + px - x, element.y + py - y) < 8) return true;
    }
    return false;
  }

  if (type === 'line' || type === 'arrow') {
    if (element.points.length < 2) return false;
    const [p0, p1] = element.points;
    return distToSegment(x, y, element.x + p0[0], element.y + p0[1], element.x + p1[0], element.y + p1[1]) < 8;
  }

  if (type === 'text' || type === 'image') {
    return x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bh + pad;
  }

  const filled = element.fillColor && element.fillColor !== 'transparent';
  if (filled) {
    if (type === 'ellipse') {
      const cx = bx + bw / 2, cy = by + bh / 2;
      const rx = bw / 2, ry = bh / 2;
      return ((x - cx) ** 2 / rx ** 2 + (y - cy) ** 2 / ry ** 2) <= 1;
    }
    if (type === 'diamond') {
      const cx = bx + bw / 2, cy = by + bh / 2;
      return Math.abs(x - cx) / (bw / 2) + Math.abs(y - cy) / (bh / 2) <= 1;
    }
    return x >= bx && x <= bx + bw && y >= by && y <= by + bh;
  }

  return x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bh + pad;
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
    if (el.locked) return false;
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

// Smart alignment guides - find snap points among other elements
export function findSnapGuides(dragBounds, elements, excludeIds, threshold = 5) {
  const guides = [];
  const snaps = { x: null, y: null };

  const dragCX = dragBounds.x + dragBounds.width / 2;
  const dragCY = dragBounds.y + dragBounds.height / 2;
  const dragRight = dragBounds.x + dragBounds.width;
  const dragBottom = dragBounds.y + dragBounds.height;

  for (const el of elements) {
    if (excludeIds.includes(el.id)) continue;
    const b = getElementBounds(el);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const right = b.x + b.width;
    const bottom = b.y + b.height;

    // Horizontal alignment checks
    const hChecks = [
      { drag: dragBounds.x, target: b.x },
      { drag: dragBounds.x, target: right },
      { drag: dragBounds.x, target: cx },
      { drag: dragRight, target: b.x },
      { drag: dragRight, target: right },
      { drag: dragRight, target: cx },
      { drag: dragCX, target: cx },
    ];

    for (const check of hChecks) {
      if (Math.abs(check.drag - check.target) < threshold) {
        if (snaps.x === null || Math.abs(check.drag - check.target) < Math.abs(snaps.x)) {
          snaps.x = check.target - check.drag;
          guides.push({ type: 'vertical', x: check.target });
        }
      }
    }

    // Vertical alignment checks
    const vChecks = [
      { drag: dragBounds.y, target: b.y },
      { drag: dragBounds.y, target: bottom },
      { drag: dragBounds.y, target: cy },
      { drag: dragBottom, target: b.y },
      { drag: dragBottom, target: bottom },
      { drag: dragBottom, target: cy },
      { drag: dragCY, target: cy },
    ];

    for (const check of vChecks) {
      if (Math.abs(check.drag - check.target) < threshold) {
        if (snaps.y === null || Math.abs(check.drag - check.target) < Math.abs(snaps.y)) {
          snaps.y = check.target - check.drag;
          guides.push({ type: 'horizontal', y: check.target });
        }
      }
    }
  }

  return { guides: guides.slice(0, 4), snaps };
}
