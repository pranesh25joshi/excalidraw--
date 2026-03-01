import { nanoid } from 'nanoid';

// Offscreen canvas for text measurement
let _measureCanvas = null;
function getMeasureCtx() {
  if (!_measureCanvas) {
    _measureCanvas = document.createElement('canvas');
  }
  return _measureCanvas.getContext('2d');
}

export function measureTextWidth(text, fontSize, fontFamily) {
  const ctx = getMeasureCtx();
  ctx.font = `${fontSize}px ${fontFamily}`;
  return ctx.measureText(text).width;
}

/**
 * Word-wrap text to fit within maxWidth.
 * Splits on explicit newlines first, then wraps long lines by word.
 * Returns an array of display lines.
 */
export function wrapText(text, fontSize, fontFamily, maxWidth) {
  if (!text) return [''];
  const ctx = getMeasureCtx();
  ctx.font = `${fontSize}px ${fontFamily}`;
  const paragraphs = text.split('\n');
  const lines = [];
  for (const para of paragraphs) {
    if (!para) { lines.push(''); continue; }
    const words = para.split(/( +)/);
    let currentLine = '';
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const testLine = currentLine ? currentLine + word : word;
      const testWidth = ctx.measureText(testLine).width;
      if (testWidth > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word.trimStart();
      } else {
        currentLine = testLine;
      }
    }
    lines.push(currentLine);
  }
  return lines;
}

export function getTextDimensions(text, fontSize, fontFamily, maxWidth) {
  const lines = maxWidth && maxWidth > 0
    ? wrapText(text, fontSize, fontFamily, maxWidth)
    : text.split('\n');
  const lineHeight = fontSize * 1.4;
  const height = lines.length * lineHeight;
  let width = 0;
  const ctx = getMeasureCtx();
  ctx.font = `${fontSize}px ${fontFamily}`;
  for (const line of lines) {
    width = Math.max(width, ctx.measureText(line).width);
  }
  return { width: Math.max(60, width), height: Math.max(lineHeight, height), lines };
}

export function createElement(type, x, y, appState) {
  const base = {
    id: nanoid(),
    type,
    x,
    y,
    width: 0,
    height: 0,
    points: [],
    text: '',
    strokeColor: appState.strokeColor,
    fillColor: appState.fillColor,
    strokeWidth: appState.strokeWidth,
    strokeStyle: appState.strokeStyle,
    fillStyle: appState.fillStyle,
    roughness: appState.roughness,
    opacity: appState.opacity,
    fontSize: appState.fontSize,
    fontFamily: appState.fontFamily,
    textAlign: appState.textAlign || 'left',
    angle: 0,
    seed: Math.floor(Math.random() * 100000),
    imageData: null,
    locked: false,
    groupId: null,
    borderRadius: appState.borderRadius || 0,
    link: '',
    startArrowhead: 'none',
    endArrowhead: 'arrow',
  };

  if (type === 'freedraw') {
    base.points = [[0, 0]];
  }

  return base;
}

export function updateElement(element, x1, y1, x2, y2, shift = false) {
  if (element.type === 'freedraw') return element;

  if (element.type === 'line' || element.type === 'arrow') {
    let dx = x2 - x1;
    let dy = y2 - y1;

    if (shift) {
      const angle = Math.atan2(dy, dx);
      const len = Math.hypot(dx, dy);
      const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
      dx = Math.cos(snapped) * len;
      dy = Math.sin(snapped) * len;
    }

    return {
      ...element,
      x: x1,
      y: y1,
      width: dx,
      height: dy,
      points: [[0, 0], [dx, dy]],
    };
  }

  let minX = Math.min(x1, x2);
  let minY = Math.min(y1, y2);
  let w = Math.abs(x2 - x1);
  let h = Math.abs(y2 - y1);

  if (shift) {
    const size = Math.max(w, h);
    w = size;
    h = size;
    if (x2 < x1) minX = x1 - size;
    if (y2 < y1) minY = y1 - size;
  }

  return {
    ...element,
    x: minX,
    y: minY,
    width: w,
    height: h,
  };
}

export function addPoint(element, x, y) {
  const dx = x - element.x;
  const dy = y - element.y;
  return {
    ...element,
    points: [...element.points, [dx, dy]],
  };
}

export function moveElement(element, dx, dy) {
  return { ...element, x: element.x + dx, y: element.y + dy };
}

export function resizeElement(element, handle, dx, dy, origElement, shift = false) {
  let { x, y, width, height } = origElement;
  switch (handle) {
    case 'nw': x += dx; y += dy; width -= dx; height -= dy; break;
    case 'n':  y += dy; height -= dy; break;
    case 'ne': y += dy; width += dx; height -= dy; break;
    case 'e':  width += dx; break;
    case 'se': width += dx; height += dy; break;
    case 's':  height += dy; break;
    case 'sw': x += dx; width -= dx; height += dy; break;
    case 'w':  x += dx; width -= dx; break;
    default: break;
  }

  if (shift && origElement.width > 0 && origElement.height > 0) {
    const ratio = origElement.width / origElement.height;
    if (['nw', 'ne', 'sw', 'se'].includes(handle)) {
      const newH = Math.max(5, width) / ratio;
      if (handle === 'nw' || handle === 'ne') {
        y = origElement.y + origElement.height - newH;
      }
      height = newH;
    }
  }

  // For text elements, recalculate height based on word wrapping at new width
  if (element.type === 'text' && element.text) {
    const finalWidth = Math.max(30, width);
    const dims = getTextDimensions(element.text, element.fontSize, element.fontFamily, finalWidth);
    return { ...element, x, y, width: finalWidth, height: Math.max(5, dims.height) };
  }

  return { ...element, x, y, width: Math.max(5, width), height: Math.max(5, height) };
}

export function getElementBounds(el) {
  if (el.type === 'line' || el.type === 'arrow') {
    const x1 = el.x;
    const y1 = el.y;
    const x2 = el.x + el.width;
    const y2 = el.y + el.height;
    return {
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      width: Math.abs(el.width) || 1,
      height: Math.abs(el.height) || 1,
    };
  }
  if (el.type === 'freedraw' && el.points.length > 0) {
    const xs = el.points.map(p => el.x + p[0]);
    const ys = el.points.map(p => el.y + p[1]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);
    return { x: minX, y: minY, width: (maxX - minX) || 1, height: (maxY - minY) || 1 };
  }
  return { x: el.x, y: el.y, width: el.width || 1, height: el.height || 1 };
}

export function getResizeHandles(element) {
  const { x, y, width, height } = getElementBounds(element);
  const cx = x + width / 2;
  const cy = y + height / 2;
  const s = 8;
  return [
    { id: 'nw', x: x - s / 2,      y: y - s / 2 },
    { id: 'n',  x: cx - s / 2,     y: y - s / 2 },
    { id: 'ne', x: x + width - s/2, y: y - s / 2 },
    { id: 'e',  x: x + width - s/2, y: cy - s / 2 },
    { id: 'se', x: x + width - s/2, y: y + height - s/2 },
    { id: 's',  x: cx - s / 2,     y: y + height - s/2 },
    { id: 'sw', x: x - s / 2,      y: y + height - s/2 },
    { id: 'w',  x: x - s / 2,      y: cy - s / 2 },
  ];
}

// Alignment utilities
export function alignElements(elements, ids, direction) {
  const targets = elements.filter(e => ids.includes(e.id));
  if (targets.length < 2) return elements;

  const boundsMap = {};
  targets.forEach(e => { boundsMap[e.id] = getElementBounds(e); });

  let ref;
  switch (direction) {
    case 'left':
      ref = Math.min(...targets.map(e => boundsMap[e.id].x));
      return elements.map(el => {
        if (!ids.includes(el.id)) return el;
        const b = boundsMap[el.id];
        return { ...el, x: el.x + (ref - b.x) };
      });
    case 'right':
      ref = Math.max(...targets.map(e => boundsMap[e.id].x + boundsMap[e.id].width));
      return elements.map(el => {
        if (!ids.includes(el.id)) return el;
        const b = boundsMap[el.id];
        return { ...el, x: el.x + (ref - b.x - b.width) };
      });
    case 'center-h':
      ref = targets.reduce((s, e) => s + boundsMap[e.id].x + boundsMap[e.id].width / 2, 0) / targets.length;
      return elements.map(el => {
        if (!ids.includes(el.id)) return el;
        const b = boundsMap[el.id];
        return { ...el, x: el.x + (ref - b.x - b.width / 2) };
      });
    case 'top':
      ref = Math.min(...targets.map(e => boundsMap[e.id].y));
      return elements.map(el => {
        if (!ids.includes(el.id)) return el;
        const b = boundsMap[el.id];
        return { ...el, y: el.y + (ref - b.y) };
      });
    case 'bottom':
      ref = Math.max(...targets.map(e => boundsMap[e.id].y + boundsMap[e.id].height));
      return elements.map(el => {
        if (!ids.includes(el.id)) return el;
        const b = boundsMap[el.id];
        return { ...el, y: el.y + (ref - b.y - b.height) };
      });
    case 'center-v':
      ref = targets.reduce((s, e) => s + boundsMap[e.id].y + boundsMap[e.id].height / 2, 0) / targets.length;
      return elements.map(el => {
        if (!ids.includes(el.id)) return el;
        const b = boundsMap[el.id];
        return { ...el, y: el.y + (ref - b.y - b.height / 2) };
      });
    default:
      return elements;
  }
}

export function distributeElements(elements, ids, direction) {
  const targets = elements.filter(e => ids.includes(e.id));
  if (targets.length < 3) return elements;

  const boundsMap = {};
  targets.forEach(e => { boundsMap[e.id] = getElementBounds(e); });

  if (direction === 'horizontal') {
    const sorted = [...targets].sort((a, b) => boundsMap[a.id].x - boundsMap[b.id].x);
    const first = boundsMap[sorted[0].id];
    const last = boundsMap[sorted[sorted.length - 1].id];
    const totalWidth = sorted.reduce((s, el) => s + boundsMap[el.id].width, 0);
    const space = ((last.x + last.width) - first.x - totalWidth) / (sorted.length - 1);
    let cx = first.x;
    const posMap = {};
    sorted.forEach(el => {
      const b = boundsMap[el.id];
      posMap[el.id] = cx - b.x;
      cx += b.width + space;
    });
    return elements.map(el => {
      if (posMap[el.id] === undefined) return el;
      return { ...el, x: el.x + posMap[el.id] };
    });
  } else {
    const sorted = [...targets].sort((a, b) => boundsMap[a.id].y - boundsMap[b.id].y);
    const first = boundsMap[sorted[0].id];
    const last = boundsMap[sorted[sorted.length - 1].id];
    const totalHeight = sorted.reduce((s, el) => s + boundsMap[el.id].height, 0);
    const space = ((last.y + last.height) - first.y - totalHeight) / (sorted.length - 1);
    let cy = first.y;
    const posMap = {};
    sorted.forEach(el => {
      const b = boundsMap[el.id];
      posMap[el.id] = cy - b.y;
      cy += b.height + space;
    });
    return elements.map(el => {
      if (posMap[el.id] === undefined) return el;
      return { ...el, y: el.y + posMap[el.id] };
    });
  }
}

export function snapToGrid(x, y, gridSize = 20) {
  return {
    x: Math.round(x / gridSize) * gridSize,
    y: Math.round(y / gridSize) * gridSize,
  };
}

export function serializeElements(elements) {
  return elements.map(el => {
    const { _img, ...rest } = el;
    return rest;
  });
}

export function flipElements(elements, ids, direction) {
  const targets = elements.filter(e => ids.includes(e.id));
  if (!targets.length) return elements;

  const boundsMap = {};
  targets.forEach(e => { boundsMap[e.id] = getElementBounds(e); });

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  targets.forEach(e => {
    const b = boundsMap[e.id];
    minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width); maxY = Math.max(maxY, b.y + b.height);
  });

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return elements.map(el => {
    if (!ids.includes(el.id)) return el;
    const b = boundsMap[el.id];
    if (direction === 'horizontal') {
      const newX = centerX - (b.x + b.width - centerX);
      return { ...el, x: el.x + (newX - b.x) };
    } else {
      const newY = centerY - (b.y + b.height - centerY);
      return { ...el, y: el.y + (newY - b.y) };
    }
  });
}

export const DEFAULT_APP_STATE = {
  theme: 'light',
  strokeColor: '#1e1e2e',
  fillColor: 'transparent',
  strokeWidth: 2,
  strokeStyle: 'solid',
  fillStyle: 'hachure',
  roughness: 1,
  opacity: 100,
  fontSize: 20,
  fontFamily: 'Caveat, cursive',
  textAlign: 'left',
  gridEnabled: false,
  snapToGrid: false,
  borderRadius: 0,
  lockToolMode: false,
  zenMode: false,
  showMinimap: false,
};

// Layer ordering helpers
export function bringForward(elements, ids) {
  const result = [...elements];
  for (let i = result.length - 2; i >= 0; i--) {
    if (ids.includes(result[i].id) && !ids.includes(result[i + 1]?.id)) {
      [result[i], result[i + 1]] = [result[i + 1], result[i]];
    }
  }
  return result;
}

export function sendBackward(elements, ids) {
  const result = [...elements];
  for (let i = 1; i < result.length; i++) {
    if (ids.includes(result[i].id) && !ids.includes(result[i - 1]?.id)) {
      [result[i], result[i - 1]] = [result[i - 1], result[i]];
    }
  }
  return result;
}

// Rotation helper
export function rotateElements(elements, ids, angleDelta) {
  return elements.map(el => {
    if (!ids.includes(el.id)) return el;
    return { ...el, angle: (el.angle || 0) + angleDelta };
  });
}

// Pre-built shape library — comprehensive CS & engineering templates
export const SHAPE_LIBRARY = [
  // ════════════════════════════════════════════
  //  FLOWCHARTS
  // ════════════════════════════════════════════
  {
    category: 'Flowcharts',
    name: 'Start / End',
    elements: [
      { type: 'ellipse', x: 0, y: 0, width: 140, height: 60, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 30, y: 18, width: 80, height: 28, text: 'Start', fontSize: 20, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Flowcharts',
    name: 'Process',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 60, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 20, y: 18, width: 100, height: 28, text: 'Process', fontSize: 20, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Flowcharts',
    name: 'Decision',
    elements: [
      { type: 'diamond', x: 0, y: 0, width: 120, height: 100, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 20, y: 38, width: 80, height: 28, text: 'Yes/No?', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Flowcharts',
    name: 'I/O Block',
    elements: [
      { type: 'diamond', x: 0, y: 0, width: 160, height: 70, fillColor: '#ffd8a8', strokeColor: '#e8590c', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 30, y: 22, width: 100, height: 28, text: 'Input/Output', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#e8590c', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Flowcharts',
    name: 'Connector Arrow',
    elements: [
      { type: 'arrow', x: 0, y: 30, width: 120, height: 0, points: [[0, 0], [120, 0]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
    ],
  },
  {
    category: 'Flowcharts',
    name: 'Subroutine',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 60, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 8, y: 0, width: 144, height: 60, fillColor: 'transparent', strokeColor: '#7048e8', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 25, y: 18, width: 110, height: 28, text: 'Subroutine', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Flowcharts',
    name: 'Document',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 70, fillColor: '#fff9db', strokeColor: '#e67700', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 0, y: 55, width: 140, height: 30, fillColor: '#fff9db', strokeColor: '#e67700', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 20, y: 22, width: 100, height: 28, text: 'Document', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#e67700', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Flowcharts',
    name: 'Delay / Wait',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 50, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 25 },
      { type: 'text', x: 25, y: 13, width: 90, height: 28, text: 'Delay', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
    ],
  },

  // ════════════════════════════════════════════
  //  DATA STRUCTURES
  // ════════════════════════════════════════════
  {
    category: 'Data Structures',
    name: 'Array',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 50, height: 50, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 8, y: 13, width: 34, height: 24, text: '0', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 50, y: 0, width: 50, height: 50, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 58, y: 13, width: 34, height: 24, text: '1', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 100, y: 0, width: 50, height: 50, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 108, y: 13, width: 34, height: 24, text: '2', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 150, y: 0, width: 50, height: 50, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 158, y: 13, width: 34, height: 24, text: '3', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 200, y: 0, width: 50, height: 50, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 208, y: 13, width: 34, height: 24, text: '4', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Data Structures',
    name: 'Linked List',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 60, height: 40, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 8, width: 40, height: 24, text: 'A', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 60, y: 20, width: 30, height: 0, points: [[0, 0], [30, 0]], strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'rectangle', x: 90, y: 0, width: 60, height: 40, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 100, y: 8, width: 40, height: 24, text: 'B', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 150, y: 20, width: 30, height: 0, points: [[0, 0], [30, 0]], strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'rectangle', x: 180, y: 0, width: 60, height: 40, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 190, y: 8, width: 40, height: 24, text: 'C', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 240, y: 20, width: 30, height: 0, points: [[0, 0], [30, 0]], strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'text', x: 272, y: 8, width: 40, height: 24, text: 'null', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Data Structures',
    name: 'Stack (LIFO)',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 100, height: 35, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 6, width: 80, height: 24, text: 'TOP', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 38, width: 100, height: 35, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 44, width: 80, height: 24, text: 'Item 3', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 76, width: 100, height: 35, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 82, width: 80, height: 24, text: 'Item 2', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 114, width: 100, height: 35, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 120, width: 80, height: 24, text: 'Item 1', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 110, y: 17, width: 30, height: 0, points: [[30, 0], [0, 0]], strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'text', x: 145, y: 6, width: 50, height: 24, text: 'push/pop', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Data Structures',
    name: 'Queue (FIFO)',
    elements: [
      { type: 'rectangle', x: 40, y: 0, width: 60, height: 40, fillColor: '#ffd8a8', strokeColor: '#e8590c', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 48, y: 8, width: 44, height: 24, text: '1', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#e8590c', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 104, y: 0, width: 60, height: 40, fillColor: '#ffd8a8', strokeColor: '#e8590c', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 112, y: 8, width: 44, height: 24, text: '2', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#e8590c', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 168, y: 0, width: 60, height: 40, fillColor: '#ffd8a8', strokeColor: '#e8590c', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 176, y: 8, width: 44, height: 24, text: '3', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#e8590c', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 0, y: 20, width: 35, height: 0, points: [[0, 0], [35, 0]], strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'text', x: -10, y: 28, width: 60, height: 20, text: 'enqueue', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 232, y: 20, width: 35, height: 0, points: [[0, 0], [35, 0]], strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'text', x: 222, y: 28, width: 60, height: 20, text: 'dequeue', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Data Structures',
    name: 'Binary Tree',
    elements: [
      { type: 'ellipse', x: 80, y: 0, width: 40, height: 40, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 88, y: 8, width: 24, height: 24, text: '8', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'line', x: 90, y: 40, width: 0, height: 0, points: [[0, 0], [-50, 30]], strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 110, y: 40, width: 0, height: 0, points: [[0, 0], [50, 30]], strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 20, y: 70, width: 40, height: 40, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 28, y: 78, width: 24, height: 24, text: '4', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'ellipse', x: 140, y: 70, width: 40, height: 40, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 148, y: 78, width: 24, height: 24, text: '12', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'line', x: 30, y: 110, width: 0, height: 0, points: [[0, 0], [-20, 25]], strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 50, y: 110, width: 0, height: 0, points: [[0, 0], [20, 25]], strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: -10, y: 135, width: 36, height: 36, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: -3, y: 143, width: 22, height: 24, text: '2', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'ellipse', x: 52, y: 135, width: 36, height: 36, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 59, y: 143, width: 22, height: 24, text: '6', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Data Structures',
    name: 'Hash Table',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 70, height: 30, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 5, y: 3, width: 60, height: 24, text: 'Key', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 70, y: 0, width: 80, height: 30, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 75, y: 3, width: 70, height: 24, text: 'Value', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 30, width: 70, height: 30, fillColor: '#d3f9d8', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 5, y: 33, width: 60, height: 24, text: '"name"', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 70, y: 30, width: 80, height: 30, fillColor: '#d3f9d8', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 75, y: 33, width: 70, height: 24, text: '"Alice"', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 60, width: 70, height: 30, fillColor: '#d3f9d8', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 5, y: 63, width: 60, height: 24, text: '"age"', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 70, y: 60, width: 80, height: 30, fillColor: '#d3f9d8', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 75, y: 63, width: 70, height: 24, text: '30', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 90, width: 70, height: 30, fillColor: '#d3f9d8', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 5, y: 93, width: 60, height: 24, text: '"role"', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 70, y: 90, width: 80, height: 30, fillColor: '#d3f9d8', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 75, y: 93, width: 70, height: 24, text: '"dev"', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Data Structures',
    name: 'Graph Node',
    elements: [
      { type: 'ellipse', x: 60, y: 0, width: 44, height: 44, fillColor: '#bac8ff', strokeColor: '#4263eb', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 70, y: 10, width: 24, height: 24, text: 'A', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#4263eb', fillColor: 'transparent', textAlign: 'center' },
      { type: 'ellipse', x: 0, y: 70, width: 44, height: 44, fillColor: '#bac8ff', strokeColor: '#4263eb', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 10, y: 80, width: 24, height: 24, text: 'B', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#4263eb', fillColor: 'transparent', textAlign: 'center' },
      { type: 'ellipse', x: 120, y: 70, width: 44, height: 44, fillColor: '#bac8ff', strokeColor: '#4263eb', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 130, y: 80, width: 24, height: 24, text: 'C', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#4263eb', fillColor: 'transparent', textAlign: 'center' },
      { type: 'line', x: 72, y: 44, width: 0, height: 0, points: [[0, 0], [-50, 30]], strokeColor: '#4263eb', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 92, y: 44, width: 0, height: 0, points: [[0, 0], [50, 30]], strokeColor: '#4263eb', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 44, y: 92, width: 0, height: 0, points: [[0, 0], [76, 0]], strokeColor: '#4263eb', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
    ],
  },
  {
    category: 'Data Structures',
    name: 'Heap (Min)',
    elements: [
      { type: 'ellipse', x: 80, y: 0, width: 40, height: 40, fillColor: '#96f2d7', strokeColor: '#099268', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 88, y: 8, width: 24, height: 24, text: '1', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#099268', fillColor: 'transparent', textAlign: 'center' },
      { type: 'line', x: 90, y: 40, width: 0, height: 0, points: [[0, 0], [-45, 25]], strokeColor: '#099268', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 110, y: 40, width: 0, height: 0, points: [[0, 0], [45, 25]], strokeColor: '#099268', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 25, y: 65, width: 40, height: 40, fillColor: '#96f2d7', strokeColor: '#099268', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 33, y: 73, width: 24, height: 24, text: '3', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#099268', fillColor: 'transparent', textAlign: 'center' },
      { type: 'ellipse', x: 135, y: 65, width: 40, height: 40, fillColor: '#96f2d7', strokeColor: '#099268', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 143, y: 73, width: 24, height: 24, text: '5', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#099268', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Data Structures',
    name: 'Trie Node',
    elements: [
      { type: 'ellipse', x: 60, y: 0, width: 36, height: 36, fillColor: '#e5dbff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 66, y: 6, width: 24, height: 24, text: 'root', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'line', x: 68, y: 36, width: 0, height: 0, points: [[0, 0], [-38, 24]], strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 88, y: 36, width: 0, height: 0, points: [[0, 0], [38, 24]], strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 12, y: 60, width: 36, height: 36, fillColor: '#e5dbff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 21, y: 66, width: 18, height: 24, text: 'c', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'ellipse', x: 108, y: 60, width: 36, height: 36, fillColor: '#e5dbff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 117, y: 66, width: 18, height: 24, text: 'd', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
    ],
  },

  // ════════════════════════════════════════════
  //  ALGORITHMS
  // ════════════════════════════════════════════
  {
    category: 'Algorithms',
    name: 'For Loop',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 50, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 13, width: 140, height: 24, text: 'for i = 0 to n', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 80, y: 50, width: 0, height: 30, points: [[0, 0], [0, 30]], strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'rectangle', x: 20, y: 84, width: 120, height: 40, fillColor: '#d0ebff', strokeColor: '#1971c2', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 30, y: 92, width: 100, height: 24, text: 'loop body', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 20, y: 104, width: 0, height: 0, points: [[0, 0], [-30, 0], [-30, -84], [0, -84]], strokeColor: '#868e96', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'dashed', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
    ],
  },
  {
    category: 'Algorithms',
    name: 'If-Else Branch',
    elements: [
      { type: 'diamond', x: 40, y: 0, width: 100, height: 70, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 55, y: 22, width: 70, height: 24, text: 'cond?', fontSize: 15, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 40, y: 35, width: 0, height: 0, points: [[0, 0], [-40, 40]], strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'text', x: -15, y: 46, width: 30, height: 20, text: 'Yes', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: -30, y: 84, width: 100, height: 40, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: -20, y: 92, width: 80, height: 24, text: 'Then', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 140, y: 35, width: 0, height: 0, points: [[0, 0], [40, 40]], strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'text', x: 155, y: 46, width: 30, height: 20, text: 'No', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 110, y: 84, width: 100, height: 40, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 120, y: 92, width: 80, height: 24, text: 'Else', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Algorithms',
    name: 'Recursion',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 130, height: 44, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 10, width: 110, height: 24, text: 'f(n)', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 65, y: 44, width: 0, height: 25, points: [[0, 0], [0, 25]], strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'rectangle', x: 15, y: 72, width: 100, height: 38, fillColor: '#e5dbff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 25, y: 79, width: 80, height: 24, text: 'f(n-1)', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 65, y: 110, width: 0, height: 20, points: [[0, 0], [0, 20]], strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'rectangle', x: 28, y: 133, width: 74, height: 30, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 33, y: 137, width: 64, height: 22, text: 'base', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Algorithms',
    name: 'Sort Step',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 30, height: 60, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'rectangle', x: 35, y: 20, width: 30, height: 40, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'rectangle', x: 70, y: 30, width: 30, height: 30, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'rectangle', x: 105, y: 10, width: 30, height: 50, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'rectangle', x: 140, y: 40, width: 30, height: 20, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'arrow', x: 80, y: 68, width: 0, height: 5, points: [[0, 0], [0, 5]], strokeColor: '#495057', strokeWidth: 1, roughness: 0, opacity: 60, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'text', x: 40, y: 74, width: 90, height: 20, text: 'comparing...', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Algorithms',
    name: 'Search (Binary)',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 200, height: 36, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 80, y: 0, width: 40, height: 36, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 85, y: 6, width: 30, height: 24, text: 'mid', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 100, y: -15, width: 0, height: 10, points: [[0, 0], [0, 10]], strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'text', x: 5, y: 40, width: 30, height: 20, text: 'low', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 165, y: 40, width: 30, height: 20, text: 'high', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Algorithms',
    name: 'Big-O Complexity',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 180, height: 130, fillColor: '#f8f9fa', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 6, width: 160, height: 20, text: 'Time Complexity', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#1e1e2e', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 30, width: 160, height: 18, text: 'O(1)   - Constant', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 48, width: 160, height: 18, text: 'O(log n) - Logarithmic', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 66, width: 160, height: 18, text: 'O(n)   - Linear', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 84, width: 160, height: 18, text: 'O(n log n) - Linearithmic', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#e8590c', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 102, width: 160, height: 18, text: 'O(n²)  - Quadratic', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'left' },
    ],
  },

  // ════════════════════════════════════════════
  //  SYSTEM DESIGN
  // ════════════════════════════════════════════
  {
    category: 'System Design',
    name: 'Load Balancer',
    elements: [
      { type: 'diamond', x: 0, y: 0, width: 100, height: 80, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 15, y: 22, width: 70, height: 40, text: 'Load\nBalancer', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'System Design',
    name: 'API Gateway',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 60, fillColor: '#ffd8a8', strokeColor: '#e8590c', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 10 },
      { type: 'text', x: 10, y: 18, width: 120, height: 28, text: 'API Gateway', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#e8590c', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'System Design',
    name: 'Web Server',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 120, height: 70, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 8, width: 100, height: 22, text: 'Web Server', fontSize: 15, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 10, y: 36, width: 100, height: 24, fillColor: '#d0ebff', strokeColor: '#1971c2', strokeWidth: 1, roughness: 0, opacity: 60, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 15, y: 38, width: 90, height: 20, text: ':80  / :443', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'System Design',
    name: 'Microservice',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 110, height: 55, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 5, y: 6, width: 100, height: 20, text: 'Service', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 10, y: 30, width: 90, height: 18, fillColor: '#d3f9d8', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 0, opacity: 60, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 3 },
      { type: 'text', x: 15, y: 31, width: 80, height: 16, text: '/api/v1/*', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'System Design',
    name: 'Message Queue',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 50, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 4, width: 140, height: 18, text: 'Message Queue', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 10, y: 26, width: 25, height: 16, fillColor: '#fff3bf', strokeColor: '#f08c00', strokeWidth: 1, roughness: 0, opacity: 80, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'rectangle', x: 40, y: 26, width: 25, height: 16, fillColor: '#fff3bf', strokeColor: '#f08c00', strokeWidth: 1, roughness: 0, opacity: 80, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'rectangle', x: 70, y: 26, width: 25, height: 16, fillColor: '#fff3bf', strokeColor: '#f08c00', strokeWidth: 1, roughness: 0, opacity: 80, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'rectangle', x: 100, y: 26, width: 25, height: 16, fillColor: '#fff3bf', strokeColor: '#f08c00', strokeWidth: 1, roughness: 0, opacity: 80, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'rectangle', x: 130, y: 26, width: 25, height: 16, fillColor: '#fff3bf', strokeColor: '#f08c00', strokeWidth: 1, roughness: 0, opacity: 80, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
    ],
  },
  {
    category: 'System Design',
    name: 'Cache Layer',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 130, height: 50, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 4, width: 110, height: 20, text: 'Cache (Redis)', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 26, width: 110, height: 18, text: 'TTL: 300s', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'System Design',
    name: 'CDN Node',
    elements: [
      { type: 'ellipse', x: 10, y: 15, width: 80, height: 50, fillColor: '#99e9f2', strokeColor: '#0c8599', strokeWidth: 2, roughness: 2, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 0, y: 20, width: 50, height: 40, fillColor: '#99e9f2', strokeColor: '#0c8599', strokeWidth: 2, roughness: 2, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 45, y: 10, width: 60, height: 40, fillColor: '#99e9f2', strokeColor: '#0c8599', strokeWidth: 2, roughness: 2, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 15, y: 28, width: 70, height: 24, text: 'CDN', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#0c8599', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'System Design',
    name: 'Reverse Proxy',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 130, height: 55, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 6, width: 110, height: 20, text: 'Reverse Proxy', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 28, width: 110, height: 18, text: 'Nginx / HAProxy', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'System Design',
    name: 'Container (Docker)',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 120, height: 70, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'dashed', borderRadius: 8 },
      { type: 'rectangle', x: 8, y: 24, width: 104, height: 38, fillColor: '#d0ebff', strokeColor: '#1971c2', strokeWidth: 1, roughness: 0, opacity: 80, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 4, width: 100, height: 18, text: 'Container', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 15, y: 32, width: 90, height: 24, text: 'App Image', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'System Design',
    name: 'K8s Pod',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 150, height: 80, fillColor: '#d0ebff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 10 },
      { type: 'text', x: 10, y: 4, width: 130, height: 18, text: 'Pod', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 10, y: 28, width: 58, height: 40, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'dashed', borderRadius: 4 },
      { type: 'text', x: 14, y: 38, width: 50, height: 22, text: 'C1', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 82, y: 28, width: 58, height: 40, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'dashed', borderRadius: 4 },
      { type: 'text', x: 86, y: 38, width: 50, height: 22, text: 'C2', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'System Design',
    name: 'Rate Limiter',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 130, height: 50, fillColor: '#ffd8a8', strokeColor: '#e8590c', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 4, width: 110, height: 20, text: 'Rate Limiter', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#e8590c', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 26, width: 110, height: 18, text: '100 req/min', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'System Design',
    name: 'Service Mesh',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 180, height: 100, fillColor: 'transparent', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'dashed', borderRadius: 12 },
      { type: 'text', x: 10, y: 4, width: 160, height: 18, text: 'Service Mesh', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 10, y: 30, width: 70, height: 30, fillColor: '#e5dbff', strokeColor: '#7048e8', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 15, y: 34, width: 60, height: 22, text: 'Svc A', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 100, y: 30, width: 70, height: 30, fillColor: '#e5dbff', strokeColor: '#7048e8', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 105, y: 34, width: 60, height: 22, text: 'Svc B', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 55, y: 68, width: 70, height: 30, fillColor: '#e5dbff', strokeColor: '#7048e8', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 60, y: 72, width: 60, height: 22, text: 'Svc C', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'line', x: 80, y: 45, width: 0, height: 0, points: [[0, 0], [20, 0]], strokeColor: '#7048e8', strokeWidth: 1, roughness: 1, opacity: 60, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'dotted', borderRadius: 0 },
      { type: 'line', x: 55, y: 60, width: 0, height: 0, points: [[0, 0], [35, 20]], strokeColor: '#7048e8', strokeWidth: 1, roughness: 1, opacity: 60, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'dotted', borderRadius: 0 },
    ],
  },
  {
    category: 'System Design',
    name: 'Circuit Breaker',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 60, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 6, width: 120, height: 20, text: 'Circuit Breaker', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 30, width: 120, height: 18, text: 'State: CLOSED', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },

  // ════════════════════════════════════════════
  //  DATABASES
  // ════════════════════════════════════════════
  {
    category: 'Databases',
    name: 'Database Cylinder',
    elements: [
      { type: 'ellipse', x: 0, y: 0, width: 100, height: 30, fillColor: '#d0bfff', strokeColor: '#9c36b5', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 0, y: 15, width: 100, height: 60, fillColor: '#d0bfff', strokeColor: '#9c36b5', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 0, y: 45, width: 100, height: 30, fillColor: '#d0bfff', strokeColor: '#9c36b5', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 10, y: 32, width: 80, height: 24, text: 'DB', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#9c36b5', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Databases',
    name: 'SQL Table',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 180, height: 28, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 5, y: 4, width: 170, height: 20, text: 'users', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#1e1e2e', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 28, width: 60, height: 24, fillColor: '#f1f3f5', strokeColor: '#495057', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 4, y: 30, width: 52, height: 20, text: 'id PK', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 60, y: 28, width: 60, height: 24, fillColor: '#f1f3f5', strokeColor: '#495057', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 64, y: 30, width: 52, height: 20, text: 'name', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 120, y: 28, width: 60, height: 24, fillColor: '#f1f3f5', strokeColor: '#495057', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 124, y: 30, width: 52, height: 20, text: 'email', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 52, width: 60, height: 24, fillColor: '#fff', strokeColor: '#ced4da', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 4, y: 54, width: 52, height: 20, text: '1', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 60, y: 52, width: 60, height: 24, fillColor: '#fff', strokeColor: '#ced4da', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 64, y: 54, width: 52, height: 20, text: 'Alice', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 120, y: 52, width: 60, height: 24, fillColor: '#fff', strokeColor: '#ced4da', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 124, y: 54, width: 52, height: 20, text: 'a@b.c', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Databases',
    name: 'NoSQL Document',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 110, fillColor: '#f8f9fa', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 6, width: 140, height: 18, text: '{ document }', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 12, y: 28, width: 136, height: 16, text: '_id: "abc123"', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 12, y: 46, width: 136, height: 16, text: 'name: "Alice"', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 12, y: 64, width: 136, height: 16, text: 'tags: ["dev"]', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 12, y: 82, width: 136, height: 16, text: 'nested: { ... }', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Databases',
    name: 'Primary-Replica',
    elements: [
      { type: 'ellipse', x: 0, y: 0, width: 90, height: 26, fillColor: '#d0bfff', strokeColor: '#9c36b5', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 0, y: 13, width: 90, height: 40, fillColor: '#d0bfff', strokeColor: '#9c36b5', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 0, y: 33, width: 90, height: 26, fillColor: '#d0bfff', strokeColor: '#9c36b5', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 10, y: 22, width: 70, height: 20, text: 'Primary', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#9c36b5', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 95, y: 30, width: 30, height: 20, points: [[0, 0], [30, 20]], strokeColor: '#9c36b5', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'arrow', x: 95, y: 30, width: 30, height: 0, points: [[0, 0], [30, -20]], strokeColor: '#9c36b5', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'ellipse', x: 130, y: -8, width: 70, height: 20, fillColor: '#e5dbff', strokeColor: '#9c36b5', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 130, y: 2, width: 70, height: 28, fillColor: '#e5dbff', strokeColor: '#9c36b5', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 135, y: 5, width: 60, height: 18, text: 'Replica', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#9c36b5', fillColor: 'transparent', textAlign: 'center' },
      { type: 'ellipse', x: 130, y: 42, width: 70, height: 20, fillColor: '#e5dbff', strokeColor: '#9c36b5', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 130, y: 52, width: 70, height: 28, fillColor: '#e5dbff', strokeColor: '#9c36b5', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 135, y: 55, width: 60, height: 18, text: 'Replica', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#9c36b5', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Databases',
    name: 'Sharded DB',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 200, height: 24, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 2, width: 180, height: 20, text: 'Sharded Cluster', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 5, y: 30, width: 58, height: 40, fillColor: '#d0bfff', strokeColor: '#9c36b5', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 40, width: 48, height: 20, text: 'Shard 1', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#9c36b5', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 71, y: 30, width: 58, height: 40, fillColor: '#d0bfff', strokeColor: '#9c36b5', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 76, y: 40, width: 48, height: 20, text: 'Shard 2', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#9c36b5', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 137, y: 30, width: 58, height: 40, fillColor: '#d0bfff', strokeColor: '#9c36b5', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 142, y: 40, width: 48, height: 20, text: 'Shard 3', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#9c36b5', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Databases',
    name: 'ER Relationship',
    elements: [
      { type: 'rectangle', x: 0, y: 10, width: 80, height: 40, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 5, y: 18, width: 70, height: 24, text: 'User', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'line', x: 80, y: 30, width: 0, height: 0, points: [[0, 0], [30, 0]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'diamond', x: 110, y: 5, width: 60, height: 50, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 118, y: 18, width: 44, height: 24, text: 'has', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'center' },
      { type: 'line', x: 170, y: 30, width: 0, height: 0, points: [[0, 0], [30, 0]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 200, y: 10, width: 80, height: 40, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 205, y: 18, width: 70, height: 24, text: 'Order', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Databases',
    name: 'Connection Pool',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 150, height: 60, fillColor: '#f8f9fa', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 4, width: 130, height: 18, text: 'Connection Pool', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'ellipse', x: 10, y: 28, width: 22, height: 22, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 38, y: 28, width: 22, height: 22, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 66, y: 28, width: 22, height: 22, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 94, y: 28, width: 22, height: 22, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 122, y: 28, width: 22, height: 22, fillColor: '#dee2e6', strokeColor: '#868e96', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
    ],
  },

  // ════════════════════════════════════════════
  //  NETWORKING
  // ════════════════════════════════════════════
  {
    category: 'Networking',
    name: 'Router',
    elements: [
      { type: 'ellipse', x: 0, y: 0, width: 80, height: 80, fillColor: '#ffd8a8', strokeColor: '#e8590c', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 10, y: 28, width: 60, height: 24, text: 'Router', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#e8590c', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Networking',
    name: 'Switch',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 100, height: 50, fillColor: '#d0ebff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 14, width: 80, height: 22, text: 'Switch', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'ellipse', x: 10, y: 36, width: 8, height: 8, fillColor: '#2f9e44', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 24, y: 36, width: 8, height: 8, fillColor: '#2f9e44', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 38, y: 36, width: 8, height: 8, fillColor: '#2f9e44', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 52, y: 36, width: 8, height: 8, fillColor: '#f08c00', strokeColor: '#f08c00', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
    ],
  },
  {
    category: 'Networking',
    name: 'DNS Server',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 110, height: 60, fillColor: '#99e9f2', strokeColor: '#0c8599', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 8, width: 90, height: 20, text: 'DNS', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#0c8599', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 32, width: 90, height: 18, text: 'example.com', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Networking',
    name: 'Client-Server',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 80, height: 50, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 14, width: 60, height: 22, text: 'Client', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 84, y: 18, width: 60, height: 0, points: [[0, 0], [60, 0]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'text', x: 90, y: 0, width: 50, height: 16, text: 'request', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 144, y: 32, width: 0, height: 0, points: [[0, 0], [-60, 0]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'dashed', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'text', x: 90, y: 36, width: 50, height: 16, text: 'response', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 148, y: 0, width: 80, height: 50, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 158, y: 14, width: 60, height: 22, text: 'Server', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Networking',
    name: 'HTTP Request',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 170, height: 80, fillColor: '#f8f9fa', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'rectangle', x: 5, y: 5, width: 50, height: 18, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 3 },
      { type: 'text', x: 8, y: 5, width: 44, height: 18, text: 'GET', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 60, y: 5, width: 105, height: 18, text: '/api/users', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 5, y: 30, width: 160, height: 16, text: 'Host: api.example.com', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 5, y: 46, width: 160, height: 16, text: 'Auth: Bearer <token>', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 5, y: 62, width: 160, height: 16, text: 'Content-Type: application/json', fontSize: 9, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Networking',
    name: 'WebSocket',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 80, height: 40, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 8, y: 8, width: 64, height: 24, text: 'Client', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 84, y: 14, width: 60, height: 0, points: [[0, 0], [60, 0]], strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'arrow', borderRadius: 0 },
      { type: 'text', x: 88, y: -2, width: 52, height: 14, text: 'WS://', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 84, y: 26, width: 60, height: 0, points: [[0, 0], [60, 0]], strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'arrow', borderRadius: 0 },
      { type: 'text', x: 88, y: 30, width: 52, height: 14, text: 'duplex', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 148, y: 0, width: 80, height: 40, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 156, y: 8, width: 64, height: 24, text: 'Server', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Networking',
    name: 'TCP/IP Layers',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 30, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 4, width: 140, height: 22, text: 'Application', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 34, width: 160, height: 30, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 38, width: 140, height: 22, text: 'Transport', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 68, width: 160, height: 30, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 72, width: 140, height: 22, text: 'Internet', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 0, y: 102, width: 160, height: 30, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 106, width: 140, height: 22, text: 'Network Access', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Networking',
    name: 'Proxy Server',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 110, height: 50, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 14, width: 90, height: 22, text: 'Proxy', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
    ],
  },

  // ════════════════════════════════════════════
  //  SECURITY
  // ════════════════════════════════════════════
  {
    category: 'Security',
    name: 'Firewall',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 20, height: 100, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 20, y: 10, width: 20, height: 80, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 40, y: 0, width: 20, height: 100, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 60, y: 10, width: 20, height: 80, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 80, y: 0, width: 20, height: 100, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 5, y: 104, width: 90, height: 20, text: 'Firewall', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Security',
    name: 'Auth Module',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 70, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 6, width: 120, height: 20, text: 'Authentication', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 28, width: 120, height: 16, text: 'OAuth 2.0 / JWT', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 46, width: 120, height: 16, text: 'MFA Enabled', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Security',
    name: 'SSL/TLS',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 130, height: 55, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 6, width: 110, height: 20, text: 'SSL / TLS', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 30, width: 110, height: 18, text: 'HTTPS :443', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Security',
    name: 'WAF',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 55, fillColor: '#ffd8a8', strokeColor: '#e8590c', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 4, width: 120, height: 20, text: 'WAF', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#e8590c', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 26, width: 120, height: 18, text: 'Web App Firewall', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Security',
    name: 'Encryption',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 60, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 6, width: 120, height: 20, text: 'Encryption', fontSize: 15, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 30, width: 120, height: 18, text: 'AES-256 / RSA', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Security',
    name: 'DDoS Shield',
    elements: [
      { type: 'ellipse', x: 0, y: 0, width: 100, height: 110, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 3, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 15, y: 30, width: 70, height: 24, text: 'DDoS', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 15, y: 52, width: 70, height: 20, text: 'Shield', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Security',
    name: 'VPN Tunnel',
    elements: [
      { type: 'rectangle', x: 0, y: 10, width: 70, height: 35, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 8, y: 16, width: 54, height: 22, text: 'Site A', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 75, y: 0, width: 90, height: 55, fillColor: 'transparent', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 60, fillStyle: 'solid', strokeStyle: 'dashed', borderRadius: 20 },
      { type: 'text', x: 88, y: 38, width: 60, height: 14, text: 'VPN Tunnel', fontSize: 9, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 74, y: 27, width: 90, height: 0, points: [[0, 0], [90, 0]], strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'arrow', borderRadius: 0 },
      { type: 'rectangle', x: 170, y: 10, width: 70, height: 35, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 178, y: 16, width: 54, height: 22, text: 'Site B', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Security',
    name: 'JWT Token',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 70, fillColor: '#f8f9fa', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 4, width: 140, height: 18, text: 'JWT', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 5, y: 26, width: 46, height: 16, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 3 },
      { type: 'text', x: 8, y: 26, width: 40, height: 16, text: 'Header', fontSize: 9, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 57, y: 26, width: 46, height: 16, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 3 },
      { type: 'text', x: 60, y: 26, width: 40, height: 16, text: 'Payload', fontSize: 9, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 109, y: 26, width: 46, height: 16, fillColor: '#99e9f2', strokeColor: '#0c8599', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 3 },
      { type: 'text', x: 112, y: 26, width: 40, height: 16, text: 'Sig', fontSize: 9, fontFamily: 'Helvetica', strokeColor: '#0c8599', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 5, y: 48, width: 150, height: 16, text: 'eyJhbGciOi...', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },

  // ════════════════════════════════════════════
  //  OPERATING SYSTEMS
  // ════════════════════════════════════════════
  {
    category: 'Operating Systems',
    name: 'Process',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 120, height: 60, fillColor: '#96f2d7', strokeColor: '#099268', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 6, width: 100, height: 20, text: 'Process', fontSize: 15, fontFamily: 'Helvetica', strokeColor: '#099268', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 28, width: 100, height: 16, text: 'PID: 1234', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 42, width: 100, height: 16, text: 'State: Running', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Operating Systems',
    name: 'Thread',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 90, height: 45, fillColor: '#c3fae8', strokeColor: '#099268', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'dashed', borderRadius: 6 },
      { type: 'text', x: 8, y: 6, width: 74, height: 18, text: 'Thread', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#099268', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 8, y: 24, width: 74, height: 16, text: 'TID: 01', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Operating Systems',
    name: 'CPU Core',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 90, height: 90, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'rectangle', x: 15, y: 15, width: 60, height: 60, fillColor: '#495057', strokeColor: '#343a40', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'text', x: 20, y: 32, width: 50, height: 26, text: 'CPU', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#f8f9fa', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Operating Systems',
    name: 'Memory (RAM)',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 150, height: 70, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 10, y: 4, width: 130, height: 18, text: 'Memory (RAM)', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 5, y: 26, width: 40, height: 18, fillColor: '#2f9e44', strokeColor: '#2f9e44', strokeWidth: 0, roughness: 0, opacity: 60, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'rectangle', x: 45, y: 26, width: 30, height: 18, fillColor: '#f08c00', strokeColor: '#f08c00', strokeWidth: 0, roughness: 0, opacity: 60, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'rectangle', x: 75, y: 26, width: 70, height: 18, fillColor: '#dee2e6', strokeColor: '#ced4da', strokeWidth: 0, roughness: 0, opacity: 60, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'text', x: 5, y: 48, width: 140, height: 16, text: 'Used: 3.2GB / 8GB', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Operating Systems',
    name: 'Disk / Storage',
    elements: [
      { type: 'ellipse', x: 0, y: 0, width: 100, height: 100, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 35, y: 35, width: 30, height: 30, fillColor: '#495057', strokeColor: '#343a40', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 15, y: 104, width: 70, height: 20, text: 'Disk', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Operating Systems',
    name: 'Kernel',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 50, fillColor: '#343a40', strokeColor: '#1e1e2e', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 14, width: 140, height: 22, text: 'Kernel', fontSize: 18, fontFamily: 'Helvetica', strokeColor: '#f8f9fa', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Operating Systems',
    name: 'Mutex / Lock',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 100, height: 50, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 6, width: 80, height: 18, text: 'Mutex', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 26, width: 80, height: 16, text: 'LOCKED', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Operating Systems',
    name: 'Semaphore',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 110, height: 50, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 4, width: 90, height: 18, text: 'Semaphore', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 26, width: 90, height: 16, text: 'Count: 3', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Operating Systems',
    name: 'File System',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 100, fillColor: '#f8f9fa', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 4, width: 120, height: 18, text: '/root', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#1e1e2e', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 20, y: 24, width: 110, height: 16, text: '/bin', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 20, y: 42, width: 110, height: 16, text: '/etc', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 20, y: 60, width: 110, height: 16, text: '/home', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 20, y: 78, width: 110, height: 16, text: '/var', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Operating Systems',
    name: 'Scheduler',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 55, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 6, width: 120, height: 20, text: 'Scheduler', fontSize: 15, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 28, width: 120, height: 18, text: 'Round Robin', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },

  // ════════════════════════════════════════════
  //  DEVELOPMENT
  // ════════════════════════════════════════════
  {
    category: 'Development',
    name: 'Git Branch',
    elements: [
      { type: 'ellipse', x: 0, y: 30, width: 16, height: 16, fillColor: '#2f9e44', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 16, y: 38, width: 0, height: 0, points: [[0, 0], [30, 0]], strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 46, y: 30, width: 16, height: 16, fillColor: '#2f9e44', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 62, y: 38, width: 0, height: 0, points: [[0, 0], [30, 0]], strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 92, y: 30, width: 16, height: 16, fillColor: '#2f9e44', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 54, y: 30, width: 0, height: 0, points: [[0, 0], [20, -22]], strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 66, y: 0, width: 16, height: 16, fillColor: '#1971c2', strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 82, y: 8, width: 0, height: 0, points: [[0, 0], [30, 0]], strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 112, y: 0, width: 16, height: 16, fillColor: '#1971c2', strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 0, y: 50, width: 40, height: 16, text: 'main', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 70, y: -18, width: 60, height: 16, text: 'feature', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Development',
    name: 'CI/CD Pipeline',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 70, height: 40, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 5, y: 8, width: 60, height: 24, text: 'Build', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 74, y: 20, width: 20, height: 0, points: [[0, 0], [20, 0]], strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'rectangle', x: 98, y: 0, width: 70, height: 40, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 103, y: 8, width: 60, height: 24, text: 'Test', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 172, y: 20, width: 20, height: 0, points: [[0, 0], [20, 0]], strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'rectangle', x: 196, y: 0, width: 70, height: 40, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 201, y: 8, width: 60, height: 24, text: 'Deploy', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Development',
    name: 'API Endpoint',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 55, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'rectangle', x: 8, y: 6, width: 40, height: 18, fillColor: '#2f9e44', strokeColor: '#2f9e44', strokeWidth: 0, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 3 },
      { type: 'text', x: 10, y: 6, width: 36, height: 18, text: 'GET', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#fff', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 54, y: 6, width: 100, height: 18, text: '/api/v1/users', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 8, y: 30, width: 144, height: 18, text: '200 OK | JSON', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Development',
    name: 'Sprint Card',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 90, fillColor: '#fff9db', strokeColor: '#e67700', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 24, fillColor: '#ffec99', strokeColor: '#e67700', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 8, y: 2, width: 144, height: 20, text: 'US-123: User Story', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#e67700', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 8, y: 30, width: 144, height: 16, text: 'As a user I want...', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'left' },
      { type: 'rectangle', x: 8, y: 52, width: 40, height: 16, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 3 },
      { type: 'text', x: 10, y: 52, width: 36, height: 16, text: 'P1', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 54, y: 52, width: 40, height: 16, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 3 },
      { type: 'text', x: 56, y: 52, width: 36, height: 16, text: '5 SP', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 8, y: 72, width: 144, height: 14, text: 'Assigned: Team A', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Development',
    name: 'Bug Report',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 150, height: 70, fillColor: '#fff5f5', strokeColor: '#e03131', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'rectangle', x: 0, y: 0, width: 150, height: 22, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 8, y: 2, width: 134, height: 18, text: 'BUG-456', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 8, y: 28, width: 134, height: 16, text: 'Crash on login', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'left' },
      { type: 'rectangle', x: 8, y: 48, width: 50, height: 16, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 3 },
      { type: 'text', x: 10, y: 48, width: 46, height: 16, text: 'Critical', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Development',
    name: 'Code Module',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 130, height: 70, fillColor: '#f8f9fa', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 4, width: 110, height: 18, text: 'module.ts', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 26, width: 110, height: 14, text: 'export class...', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 42, width: 110, height: 14, text: 'import {...}', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Development',
    name: 'Test Suite',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 150, height: 80, fillColor: '#f8f9fa', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 4, width: 130, height: 18, text: 'Test Suite', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 26, width: 130, height: 14, text: '✓ test_login', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 42, width: 130, height: 14, text: '✓ test_signup', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 58, width: 130, height: 14, text: '✗ test_payment', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Development',
    name: 'Deployment',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 130, height: 55, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 6, width: 110, height: 20, text: 'Deploy', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 28, width: 110, height: 18, text: 'v2.1.0 → prod', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },

  // ════════════════════════════════════════════
  //  CLOUD & INFRASTRUCTURE
  // ════════════════════════════════════════════
  {
    category: 'Cloud',
    name: 'Cloud Server',
    elements: [
      { type: 'ellipse', x: 10, y: 15, width: 80, height: 50, fillColor: '#99e9f2', strokeColor: '#0c8599', strokeWidth: 2, roughness: 2, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 0, y: 20, width: 50, height: 40, fillColor: '#99e9f2', strokeColor: '#0c8599', strokeWidth: 2, roughness: 2, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 45, y: 10, width: 60, height: 40, fillColor: '#99e9f2', strokeColor: '#0c8599', strokeWidth: 2, roughness: 2, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 25, y: 50, width: 50, height: 30, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 3 },
      { type: 'text', x: 28, y: 54, width: 44, height: 22, text: 'VM', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Cloud',
    name: 'Serverless Function',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 130, height: 55, fillColor: '#ffd8a8', strokeColor: '#e8590c', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 6, width: 110, height: 20, text: 'Lambda / fn', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#e8590c', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 28, width: 110, height: 18, text: 'Event-driven', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Cloud',
    name: 'Storage Bucket',
    elements: [
      { type: 'rectangle', x: 10, y: 20, width: 80, height: 50, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'ellipse', x: 10, y: 10, width: 80, height: 24, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 18, y: 38, width: 64, height: 22, text: 'S3', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Cloud',
    name: 'Virtual Machine',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 120, height: 70, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 6, width: 100, height: 20, text: 'VM Instance', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 28, width: 100, height: 14, text: '4 vCPU / 16GB', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 44, width: 100, height: 14, text: 'Ubuntu 22.04', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Cloud',
    name: 'Container Registry',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 150, height: 60, fillColor: '#d0ebff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 6, width: 130, height: 18, text: 'Container Registry', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 28, width: 130, height: 14, text: 'myapp:latest', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 42, width: 130, height: 14, text: 'myapp:v2.0', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Cloud',
    name: 'Auto-Scaler',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 55, fillColor: '#96f2d7', strokeColor: '#099268', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 6, width: 120, height: 20, text: 'Auto-Scaler', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#099268', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 28, width: 120, height: 18, text: 'min: 2  max: 10', fontSize: 11, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'center' },
    ],
  },

  // ════════════════════════════════════════════
  //  SOFTWARE PATTERNS
  // ════════════════════════════════════════════
  {
    category: 'Patterns',
    name: 'MVC Pattern',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 80, height: 40, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 8, width: 60, height: 24, text: 'View', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 100, y: 0, width: 80, height: 40, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 110, y: 8, width: 60, height: 24, text: 'Controller', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 50, y: 60, width: 80, height: 40, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 60, y: 68, width: 60, height: 24, text: 'Model', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 80, y: 20, width: 20, height: 0, points: [[0, 0], [20, 0]], strokeColor: '#495057', strokeWidth: 1, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'arrow', borderRadius: 0 },
      { type: 'arrow', x: 140, y: 40, width: 0, height: 0, points: [[0, 0], [-30, 24]], strokeColor: '#495057', strokeWidth: 1, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'arrow', x: 50, y: 60, width: 0, height: 0, points: [[0, 0], [-20, -24]], strokeColor: '#495057', strokeWidth: 1, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
    ],
  },
  {
    category: 'Patterns',
    name: 'Observer Pattern',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 90, height: 40, fillColor: '#d0bfff', strokeColor: '#7048e8', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 8, y: 8, width: 74, height: 24, text: 'Subject', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 50, y: 44, width: 0, height: 0, points: [[0, 0], [-40, 20]], strokeColor: '#7048e8', strokeWidth: 1, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'arrow', x: 50, y: 44, width: 0, height: 0, points: [[0, 0], [40, 20]], strokeColor: '#7048e8', strokeWidth: 1, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'rectangle', x: -30, y: 68, width: 70, height: 30, fillColor: '#e5dbff', strokeColor: '#7048e8', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: -25, y: 72, width: 60, height: 22, text: 'Obs 1', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 50, y: 68, width: 70, height: 30, fillColor: '#e5dbff', strokeColor: '#7048e8', strokeWidth: 1, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 55, y: 72, width: 60, height: 22, text: 'Obs 2', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#7048e8', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Patterns',
    name: 'Pub/Sub',
    elements: [
      { type: 'rectangle', x: 0, y: 30, width: 60, height: 30, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 5, y: 34, width: 50, height: 22, text: 'Pub', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 64, y: 45, width: 30, height: 0, points: [[0, 0], [30, 0]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'rectangle', x: 98, y: 15, width: 70, height: 60, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 103, y: 30, width: 60, height: 24, text: 'Topic', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'center' },
      { type: 'arrow', x: 172, y: 30, width: 30, height: 0, points: [[0, 0], [30, -15]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'arrow', x: 172, y: 60, width: 30, height: 0, points: [[0, 0], [30, 15]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
      { type: 'rectangle', x: 206, y: 0, width: 60, height: 30, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 211, y: 4, width: 50, height: 22, text: 'Sub 1', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 206, y: 60, width: 60, height: 30, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 211, y: 64, width: 50, height: 22, text: 'Sub 2', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'Patterns',
    name: 'Singleton',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 80, fillColor: '#f1f3f5', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 24, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 10, y: 2, width: 120, height: 20, text: 'Singleton', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 30, width: 120, height: 14, text: '- instance: Self', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 46, width: 120, height: 14, text: '- constructor()', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 60, width: 120, height: 14, text: '+ getInstance(): Self', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'left' },
    ],
  },

  // ════════════════════════════════════════════
  //  WEB DEVELOPMENT
  // ════════════════════════════════════════════
  {
    category: 'Web Dev',
    name: 'Browser Window',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 200, height: 130, fillColor: '#f8f9fa', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'rectangle', x: 0, y: 0, width: 200, height: 28, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 8, y: 8, width: 12, height: 12, fillColor: '#e03131', strokeColor: '#e03131', strokeWidth: 0, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 24, y: 8, width: 12, height: 12, fillColor: '#f08c00', strokeColor: '#f08c00', strokeWidth: 0, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'ellipse', x: 40, y: 8, width: 12, height: 12, fillColor: '#2f9e44', strokeColor: '#2f9e44', strokeWidth: 0, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'rectangle', x: 60, y: 6, width: 132, height: 16, fillColor: '#fff', strokeColor: '#ced4da', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 65, y: 6, width: 122, height: 16, text: 'https://example.com', fontSize: 9, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Web Dev',
    name: 'React Component',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 70, fillColor: '#d0ebff', strokeColor: '#1971c2', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 4, width: 120, height: 18, text: '<Component />', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 26, width: 120, height: 14, text: 'props: { ... }', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 42, width: 120, height: 14, text: 'state: { ... }', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Web Dev',
    name: 'REST API',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 170, height: 100, fillColor: '#f8f9fa', strokeColor: '#495057', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 6 },
      { type: 'text', x: 10, y: 4, width: 150, height: 18, text: 'REST API', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
      { type: 'rectangle', x: 8, y: 26, width: 40, height: 14, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 0, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'text', x: 10, y: 26, width: 36, height: 14, text: 'GET', fontSize: 9, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 52, y: 26, width: 110, height: 14, text: '/users', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'rectangle', x: 8, y: 44, width: 40, height: 14, fillColor: '#a5d8ff', strokeColor: '#1971c2', strokeWidth: 0, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'text', x: 10, y: 44, width: 36, height: 14, text: 'POST', fontSize: 9, fontFamily: 'Helvetica', strokeColor: '#1971c2', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 52, y: 44, width: 110, height: 14, text: '/users', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'rectangle', x: 8, y: 62, width: 40, height: 14, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 0, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'text', x: 10, y: 62, width: 36, height: 14, text: 'PUT', fontSize: 9, fontFamily: 'Helvetica', strokeColor: '#f08c00', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 52, y: 62, width: 110, height: 14, text: '/users/:id', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'rectangle', x: 8, y: 80, width: 40, height: 14, fillColor: '#ffc9c9', strokeColor: '#e03131', strokeWidth: 0, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 2 },
      { type: 'text', x: 10, y: 80, width: 36, height: 14, text: 'DEL', fontSize: 9, fontFamily: 'Helvetica', strokeColor: '#e03131', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 52, y: 80, width: 110, height: 14, text: '/users/:id', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'Web Dev',
    name: 'Cookie / Session',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 140, height: 55, fillColor: '#fff3bf', strokeColor: '#e67700', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 8 },
      { type: 'text', x: 10, y: 6, width: 120, height: 18, text: 'Cookie', fontSize: 14, fontFamily: 'Helvetica', strokeColor: '#e67700', fillColor: 'transparent', textAlign: 'center' },
      { type: 'text', x: 10, y: 26, width: 120, height: 14, text: 'sessionId=abc123', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
      { type: 'text', x: 10, y: 38, width: 120, height: 14, text: 'HttpOnly; Secure', fontSize: 10, fontFamily: 'Helvetica', strokeColor: '#868e96', fillColor: 'transparent', textAlign: 'left' },
    ],
  },

  // ════════════════════════════════════════════
  //  GENERAL / UTILITY
  // ════════════════════════════════════════════
  {
    category: 'General',
    name: 'Sticky Note',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 160, height: 160, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 4 },
      { type: 'text', x: 12, y: 12, width: 136, height: 28, text: 'Note...', fontSize: 16, fontFamily: 'Caveat, cursive', strokeColor: '#1e1e2e', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'General',
    name: 'Button',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 120, height: 40, fillColor: '#6965db', strokeColor: '#5753c9', strokeWidth: 1, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 20 },
      { type: 'text', x: 20, y: 8, width: 80, height: 28, text: 'Click Me', fontSize: 16, fontFamily: 'Helvetica', strokeColor: '#ffffff', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'General',
    name: 'Arrow Down',
    elements: [
      { type: 'arrow', x: 60, y: 0, width: 0, height: 80, points: [[0, 0], [0, 80]], strokeColor: '#1971c2', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', endArrowhead: 'arrow', startArrowhead: 'none', borderRadius: 0 },
    ],
  },
  {
    category: 'General',
    name: 'Label Badge',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 80, height: 28, fillColor: '#1971c2', strokeColor: '#1971c2', strokeWidth: 0, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 14 },
      { type: 'text', x: 8, y: 4, width: 64, height: 20, text: 'Label', fontSize: 13, fontFamily: 'Helvetica', strokeColor: '#ffffff', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'General',
    name: 'Divider Line',
    elements: [
      { type: 'line', x: 0, y: 20, width: 200, height: 0, points: [[0, 0], [200, 0]], strokeColor: '#ced4da', strokeWidth: 2, roughness: 0, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
    ],
  },
  {
    category: 'General',
    name: 'Annotation',
    elements: [
      { type: 'rectangle', x: 0, y: 0, width: 200, height: 50, fillColor: '#fff3bf', strokeColor: '#e67700', strokeWidth: 1, roughness: 0, opacity: 80, fillStyle: 'solid', strokeStyle: 'dashed', borderRadius: 6 },
      { type: 'text', x: 10, y: 14, width: 180, height: 22, text: 'Add annotation here...', fontSize: 13, fontFamily: 'Caveat, cursive', strokeColor: '#e67700', fillColor: 'transparent', textAlign: 'left' },
    ],
  },
  {
    category: 'General',
    name: 'Checkmark',
    elements: [
      { type: 'ellipse', x: 0, y: 0, width: 40, height: 40, fillColor: '#b2f2bb', strokeColor: '#2f9e44', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 6, y: 6, width: 28, height: 28, text: '✓', fontSize: 22, fontFamily: 'Helvetica', strokeColor: '#2f9e44', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'General',
    name: 'Warning',
    elements: [
      { type: 'diamond', x: 0, y: 0, width: 50, height: 50, fillColor: '#ffec99', strokeColor: '#f08c00', strokeWidth: 2, roughness: 0, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'text', x: 12, y: 12, width: 26, height: 26, text: '!', fontSize: 22, fontFamily: 'Helvetica', strokeColor: '#e67700', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
  {
    category: 'General',
    name: 'User / Actor',
    elements: [
      { type: 'ellipse', x: 15, y: 0, width: 20, height: 20, fillColor: '#dee2e6', strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'solid', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 25, y: 20, width: 0, height: 0, points: [[0, 0], [0, 30]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 5, y: 30, width: 0, height: 0, points: [[0, 0], [40, 0]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 25, y: 50, width: 0, height: 0, points: [[0, 0], [-15, 20]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillColor: 'transparent', fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0 },
      { type: 'line', x: 25, y: 50, width: 0, height: 0, points: [[0, 0], [15, 20]], strokeColor: '#495057', strokeWidth: 2, roughness: 1, opacity: 100, fillStyle: 'hachure', strokeStyle: 'solid', borderRadius: 0, fillColor: 'transparent' },
      { type: 'text', x: 0, y: 72, width: 50, height: 18, text: 'User', fontSize: 12, fontFamily: 'Helvetica', strokeColor: '#495057', fillColor: 'transparent', textAlign: 'center' },
    ],
  },
];
