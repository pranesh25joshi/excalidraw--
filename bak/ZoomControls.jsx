import React from 'react';

export default function ZoomControls({ zoom, setZoom, resetView }) {
  const zoomPercent = Math.round(zoom * 100);

  function zoomIn() { setZoom(z => Math.min(z * 1.2, 20)); }
  function zoomOut() { setZoom(z => Math.max(z / 1.2, 0.05)); }
  function resetZoom() { setZoom(1); }

  return (
    <div className="zoom-controls">
      <button className="zoom-btn" onClick={zoomOut} title="Zoom out (Ctrl+-)">−</button>
      <button className="zoom-display" onClick={resetZoom} title="Reset zoom (100%)">{zoomPercent}%</button>
      <button className="zoom-btn" onClick={zoomIn} title="Zoom in (Ctrl++)">+</button>
      <button className="zoom-btn reset-btn" onClick={resetView} title="Reset view">⌖</button>
    </div>
  );
}
