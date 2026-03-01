import { nanoid } from 'nanoid';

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
    angle: 0,
    seed: Math.floor(Math.random() * 100000),
    imageData: null,
  };

  if (type === 'freedraw') {
    base.points = [[0, 0]];
  }

  return base;
}

export function updateElement(element, x1, y1, x2, y2) {
  if (element.type === 'freedraw') return element;

  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  const maxX = Math.max(x1, x2);
  const maxY = Math.max(y1, y2);

  if (element.type === 'line' || element.type === 'arrow') {
    return {
      ...element,
      x: x1,
      y: y1,
      width: x2 - x1,
      height: y2 - y1,
      points: [[0, 0], [x2 - x1, y2 - y1]],
    };
  }

  return {
    ...element,
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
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

export function resizeElement(element, handle, dx, dy, origElement) {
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
      width: Math.abs(el.width),
      height: Math.abs(el.height),
    };
  }
  if (el.type === 'freedraw' && el.points.length > 0) {
    const xs = el.points.map(p => el.x + p[0]);
    const ys = el.points.map(p => el.y + p[1]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }
  return { x: el.x, y: el.y, width: el.width, height: el.height };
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
  gridEnabled: false,
};
