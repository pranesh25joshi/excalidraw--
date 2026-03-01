import rough from 'roughjs';
import { getElementBounds } from './elements.js';

export function renderCanvas(canvas, elements, viewport, selectedIds, selectionBox, appState, activeTextId) {
  const ctx = canvas.getContext('2d');
  const { x: vpX, y: vpY, zoom } = viewport;
  const dpr = window.devicePixelRatio || 1;

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background
  if (appState.theme === 'dark') {
    ctx.fillStyle = '#121212';
  } else {
    ctx.fillStyle = '#ffffff';
  }
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Grid
  if (appState.gridEnabled) {
    drawGrid(ctx, vpX, vpY, zoom, canvas.width / dpr, canvas.height / dpr, appState.theme);
  }

  // Apply viewport transform
  ctx.translate(vpX, vpY);
  ctx.scale(zoom, zoom);

  const rc = rough.canvas(canvas);

  // Draw all elements
  for (const el of elements) {
    if (el.id === activeTextId) continue; // skip while editing
    ctx.save();
    ctx.globalAlpha = el.opacity / 100;
    drawElement(ctx, rc, el, appState.theme);
    ctx.restore();
  }

  // Draw selection
  if (selectedIds.length > 0) {
    drawSelection(ctx, elements, selectedIds);
  }

  // Draw rubber-band selection box
  if (selectionBox) {
    ctx.strokeStyle = '#6965db';
    ctx.fillStyle = 'rgba(105, 101, 219, 0.08)';
    ctx.lineWidth = 1 / zoom;
    ctx.setLineDash([4 / zoom, 4 / zoom]);
    const { x, y, width, height } = selectionBox;
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x, y, width, height);
    ctx.setLineDash([]);
  }

  ctx.restore();
}

function drawGrid(ctx, vpX, vpY, zoom, w, h, theme) {
  const gridSize = 20;
  const color = theme === 'dark' ? '#2a2a2a' : '#e5e5e5';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  const startX = (-vpX / zoom) % gridSize;
  const startY = (-vpY / zoom) % gridSize;
  ctx.save();
  ctx.translate(vpX, vpY);
  ctx.scale(zoom, zoom);
  ctx.beginPath();
  for (let x = startX - gridSize; x < w / zoom + gridSize; x += gridSize) {
    ctx.moveTo(x, -vpY / zoom);
    ctx.lineTo(x, (-vpY + h) / zoom);
  }
  for (let y = startY - gridSize; y < h / zoom + gridSize; y += gridSize) {
    ctx.moveTo(-vpX / zoom, y);
    ctx.lineTo((-vpX + w) / zoom, y);
  }
  ctx.stroke();
  ctx.restore();
}

function getRoughOptions(el) {
  const opts = {
    stroke: el.strokeColor,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
    seed: el.seed,
    bowing: 1,
  };
  if (el.strokeStyle === 'dashed') opts.strokeLineDash = [8, 8];
  else if (el.strokeStyle === 'dotted') opts.strokeLineDash = [2, 6];

  if (el.fillColor && el.fillColor !== 'transparent') {
    opts.fill = el.fillColor;
    opts.fillStyle = el.fillStyle === 'none' ? 'solid' : (el.fillStyle || 'hachure');
    if (el.fillStyle === 'none') opts.fill = 'transparent';
  }

  return opts;
}

function drawElement(ctx, rc, el, theme) {
  switch (el.type) {
    case 'rectangle':
      rc.rectangle(el.x, el.y, el.width, el.height, getRoughOptions(el));
      break;

    case 'ellipse': {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      rc.ellipse(cx, cy, el.width, el.height, getRoughOptions(el));
      break;
    }

    case 'diamond': {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      rc.polygon([
        [cx, el.y],
        [el.x + el.width, cy],
        [cx, el.y + el.height],
        [el.x, cy],
      ], getRoughOptions(el));
      break;
    }

    case 'line': {
      if (el.points.length < 2) break;
      const [p0, p1] = el.points;
      rc.line(el.x + p0[0], el.y + p0[1], el.x + p1[0], el.y + p1[1], getRoughOptions(el));
      break;
    }

    case 'arrow': {
      if (el.points.length < 2) break;
      const [p0, p1] = el.points;
      const ax = el.x + p0[0], ay = el.y + p0[1];
      const bx = el.x + p1[0], by = el.y + p1[1];
      rc.line(ax, ay, bx, by, getRoughOptions(el));
      // Draw arrowhead
      const angle = Math.atan2(by - ay, bx - ax);
      const headLen = Math.max(12, el.strokeWidth * 4);
      const a1x = bx - headLen * Math.cos(angle - 0.5);
      const a1y = by - headLen * Math.sin(angle - 0.5);
      const a2x = bx - headLen * Math.cos(angle + 0.5);
      const a2y = by - headLen * Math.sin(angle + 0.5);
      rc.linearPath([[a1x, a1y], [bx, by], [a2x, a2y]], {
        ...getRoughOptions(el),
        fill: undefined,
        fillStyle: undefined,
      });
      break;
    }

    case 'freedraw': {
      if (el.points.length < 2) break;
      const pts = el.points.map(([px, py]) => [el.x + px, el.y + py]);
      ctx.beginPath();
      ctx.strokeStyle = el.strokeColor;
      ctx.lineWidth = el.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (el.strokeStyle === 'dashed') ctx.setLineDash([8, 8]);
      else if (el.strokeStyle === 'dotted') ctx.setLineDash([2, 6]);
      else ctx.setLineDash([]);
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    case 'text': {
      if (!el.text) break;
      ctx.fillStyle = el.strokeColor;
      ctx.font = `${el.fontSize}px ${el.fontFamily}`;
      ctx.textBaseline = 'top';
      const lines = el.text.split('\n');
      const lineHeight = el.fontSize * 1.4;
      lines.forEach((line, i) => {
        ctx.fillText(line, el.x, el.y + i * lineHeight);
      });
      break;
    }

    case 'image': {
      if (!el._img) break;
      ctx.drawImage(el._img, el.x, el.y, el.width, el.height);
      break;
    }

    default:
      break;
  }
}

function drawSelection(ctx, elements, selectedIds) {
  const selected = elements.filter(e => selectedIds.includes(e.id));
  if (!selected.length) return;

  // Compute combined bounds
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of selected) {
    const b = getElementBounds(el);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  const pad = 6;
  const bx = minX - pad;
  const by = minY - pad;
  const bw = (maxX - minX) + pad * 2;
  const bh = (maxY - minY) + pad * 2;

  ctx.strokeStyle = '#6965db';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([]);
  ctx.strokeRect(bx, by, bw, bh);

  // Resize handles
  const handleSize = 8;
  const handles = [
    [bx - handleSize/2, by - handleSize/2],
    [bx + bw/2 - handleSize/2, by - handleSize/2],
    [bx + bw - handleSize/2, by - handleSize/2],
    [bx + bw - handleSize/2, by + bh/2 - handleSize/2],
    [bx + bw - handleSize/2, by + bh - handleSize/2],
    [bx + bw/2 - handleSize/2, by + bh - handleSize/2],
    [bx - handleSize/2, by + bh - handleSize/2],
    [bx - handleSize/2, by + bh/2 - handleSize/2],
  ];

  for (const [hx, hy] of handles) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx, hy, handleSize, handleSize);
    ctx.strokeRect(hx, hy, handleSize, handleSize);
  }
}
