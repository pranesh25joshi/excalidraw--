import React from 'react';

export default function StatusBar({ elements, selectedIds, viewport, appState }) {
  const total = elements.length;
  const selected = selectedIds.length;
  const zoomPct = Math.round(viewport.zoom * 100);

  return (
    <div className="status-bar">
      <span className="status-item">
        {total} element{total !== 1 ? 's' : ''}
        {selected > 0 && ` · ${selected} selected`}
      </span>
      <span className="status-spacer" />
      <span className="status-item">{zoomPct}%</span>
      <span className="status-item">{appState.theme === 'dark' ? '🌙' : '☀️'}</span>
      {appState.gridEnabled && <span className="status-item">Grid</span>}
      {appState.snapToGrid && <span className="status-item">Snap</span>}
    </div>
  );
}
