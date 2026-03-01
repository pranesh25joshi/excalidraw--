import rough from 'roughjs';
import { getElementBounds, wrapText } from './elements.js';

export function renderCanvas(canvas, elements, viewport, selectedIds, selectionBox, appState, activeTextId) {
  const ctx = canvas.getContext('2d');
  const { x: vpX, y: vpY, zoom } = viewport;
  const dpr = window.devicePixelRatio || 1;

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background
  if (appState.canvasBackground === 'transparent') {
    // transparent - don't fill
  } else if (appState.theme === 'dark') {
    ctx.fillStyle = '#121212';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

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
    if (el.id === activeTextId) continue;
    ctx.save();
    ctx.globalAlpha = el.opacity / 100;

    // Apply rotation
    if (el.angle) {
      const b = getElementBounds(el);
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      ctx.translate(cx, cy);
      ctx.rotate(el.angle);
      ctx.translate(-cx, -cy);
    }

    drawElement(ctx, rc, el, appState.theme);

    // Lock indicator
    if (el.locked) {
      const b = getElementBounds(el);
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = appState.theme === 'dark' ? '#888' : '#999';
      ctx.font = '12px sans-serif';
      ctx.fillText('🔒', b.x + b.width - 14, b.y - 4);
      ctx.restore();
    }

    ctx.restore();
  }

  // Draw selection
  if (selectedIds.length > 0) {
    drawSelection(ctx, elements, selectedIds, zoom);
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

  // Snap guides
  if (appState._guides) {
    ctx.save();
    ctx.strokeStyle = '#f06';
    ctx.lineWidth = 1 / zoom;
    ctx.setLineDash([3 / zoom, 3 / zoom]);
    for (const guide of appState._guides) {
      ctx.beginPath();
      if (guide.type === 'vertical') {
        ctx.moveTo(guide.x, -10000);
        ctx.lineTo(guide.x, 10000);
      } else {
        ctx.moveTo(-10000, guide.y);
        ctx.lineTo(10000, guide.y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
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

function drawRoundedRect(ctx, x, y, w, h, r, opts) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  if (opts.fillColor && opts.fillColor !== 'transparent') {
    ctx.fillStyle = opts.fillColor;
    ctx.fill();
  }
  ctx.strokeStyle = opts.strokeColor;
  ctx.lineWidth = opts.strokeWidth;
  if (opts.strokeStyle === 'dashed') ctx.setLineDash([8, 8]);
  else if (opts.strokeStyle === 'dotted') ctx.setLineDash([2, 6]);
  else ctx.setLineDash([]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawElement(ctx, rc, el, theme) {
  switch (el.type) {
    case 'rectangle':
      if (el.borderRadius > 0) {
        drawRoundedRect(ctx, el.x, el.y, el.width, el.height, el.borderRadius, el);
      } else {
        rc.rectangle(el.x, el.y, el.width, el.height, getRoughOptions(el));
      }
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

      // Start arrowhead
      if (el.startArrowhead && el.startArrowhead !== 'none') {
        drawArrowhead(ctx, rc, bx, by, ax, ay, el);
      }

      // End arrowhead
      const endType = el.endArrowhead || 'arrow';
      if (endType !== 'none') {
        drawArrowhead(ctx, rc, ax, ay, bx, by, el, endType);
      }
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

      // Smooth Catmull-Rom spline for freehand
      if (pts.length <= 2) {
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      } else {
        ctx.moveTo(pts[0][0], pts[0][1]);
        // Simplify points for smoothing if too many
        const simplified = simplifyPoints(pts, 1.5);
        for (let i = 0; i < simplified.length - 1; i++) {
          const p0 = simplified[Math.max(0, i - 1)];
          const p1 = simplified[i];
          const p2 = simplified[Math.min(simplified.length - 1, i + 1)];
          const p3 = simplified[Math.min(simplified.length - 1, i + 2)];

          const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
          const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
          const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
          const cp2y = p2[1] - (p3[1] - p1[1]) / 6;

          ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2[0], p2[1]);
        }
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
      ctx.textAlign = el.textAlign || 'left';
      const maxW = el.width && el.width > 10 ? el.width : 0;
      const lines = maxW ? wrapText(el.text, el.fontSize, el.fontFamily, maxW) : el.text.split('\n');
      const lineHeight = el.fontSize * 1.4;
      const textX = el.textAlign === 'center' ? el.x + (el.width || 0) / 2
                   : el.textAlign === 'right' ? el.x + (el.width || 0)
                   : el.x;
      lines.forEach((line, i) => {
        ctx.fillText(line, textX, el.y + i * lineHeight);
      });
      break;
    }

    case 'image': {
      if (!el._img) break;
      try {
        ctx.drawImage(el._img, el.x, el.y, el.width, el.height);
      } catch (e) {
        // image not loaded yet
      }
      break;
    }

    default:
      break;
  }
}

function drawArrowhead(ctx, rc, fromX, fromY, toX, toY, el, type = 'arrow') {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const headLen = Math.max(12, el.strokeWidth * 4);

  if (type === 'arrow' || type === undefined) {
    const a1x = toX - headLen * Math.cos(angle - 0.5);
    const a1y = toY - headLen * Math.sin(angle - 0.5);
    const a2x = toX - headLen * Math.cos(angle + 0.5);
    const a2y = toY - headLen * Math.sin(angle + 0.5);
    rc.linearPath([[a1x, a1y], [toX, toY], [a2x, a2y]], {
      ...getRoughOptions(el),
      fill: undefined,
      fillStyle: undefined,
    });
  } else if (type === 'triangle') {
    const a1x = toX - headLen * Math.cos(angle - 0.4);
    const a1y = toY - headLen * Math.sin(angle - 0.4);
    const a2x = toX - headLen * Math.cos(angle + 0.4);
    const a2y = toY - headLen * Math.sin(angle + 0.4);
    rc.polygon([[toX, toY], [a1x, a1y], [a2x, a2y]], {
      ...getRoughOptions(el),
      fill: el.strokeColor,
      fillStyle: 'solid',
    });
  } else if (type === 'dot') {
    const r = headLen / 3;
    rc.circle(toX, toY, r * 2, {
      ...getRoughOptions(el),
      fill: el.strokeColor,
      fillStyle: 'solid',
    });
  }
}

function simplifyPoints(pts, tolerance) {
  if (pts.length <= 3) return pts;
  const result = [pts[0]];
  let lastKept = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    if (Math.hypot(pts[i][0] - lastKept[0], pts[i][1] - lastKept[1]) > tolerance) {
      result.push(pts[i]);
      lastKept = pts[i];
    }
  }
  result.push(pts[pts.length - 1]);
  return result;
}

function drawSelection(ctx, elements, selectedIds, zoom) {
  const selected = elements.filter(e => selectedIds.includes(e.id));
  if (!selected.length) return;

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
  ctx.lineWidth = 1.5 / zoom;
  ctx.setLineDash([]);
  ctx.strokeRect(bx, by, bw, bh);

  const handleSize = 8 / zoom;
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

  // Rotation handle (circle above top-center)
  const rotHandleY = by - 28 / zoom;
  const rotHandleCX = bx + bw / 2;
  const rotHandleR = 5 / zoom;

  // Line from top-center to rotation handle
  ctx.beginPath();
  ctx.moveTo(bx + bw / 2, by);
  ctx.lineTo(rotHandleCX, rotHandleY);
  ctx.stroke();

  // Rotation handle circle
  ctx.beginPath();
  ctx.arc(rotHandleCX, rotHandleY, rotHandleR, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.stroke();
}

// Minimap rendering
export function renderMinimap(minimapCanvas, mainCanvas, elements, viewport, appState) {
  const ctx = minimapCanvas.getContext('2d');
  const mw = minimapCanvas.width;
  const mh = minimapCanvas.height;

  ctx.clearRect(0, 0, mw, mh);
  ctx.fillStyle = appState.theme === 'dark' ? '#1a1a1a' : '#f5f5f5';
  ctx.fillRect(0, 0, mw, mh);

  if (!elements.length) return;

  // Compute scene bounds
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of elements) {
    const b = getElementBounds(el);
    minX = Math.min(minX, b.x - 50);
    minY = Math.min(minY, b.y - 50);
    maxX = Math.max(maxX, b.x + b.width + 50);
    maxY = Math.max(maxY, b.y + b.height + 50);
  }

  const sceneW = maxX - minX || 1;
  const sceneH = maxY - minY || 1;
  const scale = Math.min(mw / sceneW, mh / sceneH) * 0.9;
  const offsetX = (mw - sceneW * scale) / 2;
  const offsetY = (mh - sceneH * scale) / 2;

  // Draw elements as small dots/rects
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  ctx.translate(-minX, -minY);

  for (const el of elements) {
    const b = getElementBounds(el);
    ctx.fillStyle = el.strokeColor || '#666';
    ctx.globalAlpha = 0.5;
    ctx.fillRect(b.x, b.y, Math.max(b.width, 2), Math.max(b.height, 2));
  }

  // Draw viewport rectangle
  const mainRect = mainCanvas.getBoundingClientRect();
  const vpX = -viewport.x / viewport.zoom;
  const vpY = -viewport.y / viewport.zoom;
  const vpW = mainRect.width / viewport.zoom;
  const vpH = mainRect.height / viewport.zoom;

  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#6965db';
  ctx.lineWidth = 2 / scale;
  ctx.strokeRect(vpX, vpY, vpW, vpH);
  ctx.fillStyle = 'rgba(105, 101, 219, 0.1)';
  ctx.fillRect(vpX, vpY, vpW, vpH);

  ctx.restore();
}
