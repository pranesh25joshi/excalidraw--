import React, { useRef, useEffect, useCallback } from 'react';
import { renderMinimap } from '../utils/rendering.js';

export default function Minimap({ elements, viewport, setViewport, appState, canvasRef }) {
  const minimapRef = useRef(null);

  useEffect(() => {
    const mc = minimapRef.current;
    const main = canvasRef.current;
    if (!mc || !main) return;
    mc.width = 200;
    mc.height = 140;
    renderMinimap(mc, main, elements, viewport, appState);
  });

  const handleClick = useCallback((e) => {
    const mc = minimapRef.current;
    const main = canvasRef.current;
    if (!mc || !main || elements.length === 0) return;

    const rect = mc.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const mw = mc.width;
    const mh = mc.height;

    // Recompute scene bounds (same as renderMinimap)
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const el of elements) {
      const b = { x: el.x, y: el.y, width: Math.abs(el.width || 0), height: Math.abs(el.height || 0) };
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

    const worldX = (clickX - offsetX) / scale + minX;
    const worldY = (clickY - offsetY) / scale + minY;

    const mainRect = main.getBoundingClientRect();
    setViewport(v => ({
      ...v,
      x: -(worldX - mainRect.width / (2 * v.zoom)) * v.zoom,
      y: -(worldY - mainRect.height / (2 * v.zoom)) * v.zoom,
    }));
  }, [elements, canvasRef, setViewport]);

  return (
    <div className="minimap-container" title="Click to navigate">
      <canvas ref={minimapRef} onClick={handleClick} />
    </div>
  );
}
