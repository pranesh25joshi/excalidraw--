import React from 'react';

export default function ZoomControls({ viewport, setViewport, onFitToContent }) {
  const zoomPercent = Math.round(viewport.zoom * 100);

  function zoomIn() {
    setViewport(v => {
      const newZoom = Math.min(20, v.zoom * 1.2);
      return { ...v, zoom: newZoom };
    });
  }

  function zoomOut() {
    setViewport(v => {
      const newZoom = Math.max(0.05, v.zoom / 1.2);
      return { ...v, zoom: newZoom };
    });
  }

  function resetZoom() {
    setViewport({ x: 0, y: 0, zoom: 1 });
  }

  return (
    <div className="zoom-controls">
      <button className="zoom-btn" onClick={zoomOut} title="Zoom out (Ctrl+-)">−</button>
      <button className="zoom-label" onClick={resetZoom} title="Reset zoom (Ctrl+0)">
        {zoomPercent}%
      </button>
      <button className="zoom-btn" onClick={zoomIn} title="Zoom in (Ctrl+=)">+</button>
      <button className="zoom-btn fit-btn" onClick={onFitToContent} title="Fit to content (Ctrl+Shift+1)">⊡</button>
    </div>
  );
}
