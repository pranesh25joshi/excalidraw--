import React from 'react';

const TOOLS = [
  { id: 'select',    label: 'Select',    icon: '↖', key: 'V' },
  { id: 'rectangle', label: 'Rectangle', icon: '□', key: 'R' },
  { id: 'ellipse',   label: 'Ellipse',   icon: '○', key: 'E' },
  { id: 'diamond',   label: 'Diamond',   icon: '◇', key: 'D' },
  { id: 'line',      label: 'Line',      icon: '╱', key: 'L' },
  { id: 'arrow',     label: 'Arrow',     icon: '→', key: 'A' },
  { id: 'freedraw',  label: 'Pen',       icon: '✎', key: 'P' },
  { id: 'text',      label: 'Text',      icon: 'T', key: 'T' },
  { id: 'eraser',    label: 'Eraser',    icon: '⌫', key: 'X' },
  { id: 'hand',      label: 'Hand',      icon: '✋', key: 'H' },
];

export default function Toolbar({ tool, setTool, appState, setAppState, onSave, onLoad, onExport, onHelp, onUndo, onRedo, onClear, onLibrary }) {
  return (
    <div className="toolbar">
      <div className="toolbar-group logo-group">
        <span className="logo">Excalidraw++</span>
      </div>

      <div className="toolbar-group file-group">
        <button className="toolbar-btn" onClick={onLoad} title="Open (Ctrl+O)">
          <span className="tb-icon">📂</span>
        </button>
        <button className="toolbar-btn" onClick={onSave} title="Save (Ctrl+S)">
          <span className="tb-icon">💾</span>
        </button>
        <button className="toolbar-btn" onClick={onExport} title="Export (Ctrl+Shift+E)">
          <span className="tb-icon">📤</span>
        </button>
        <button className="toolbar-btn" onClick={onClear} title="Clear canvas">
          <span className="tb-icon">🗑</span>
        </button>
      </div>

      <div className="toolbar-separator" />

      <div className="toolbar-group action-group">
        <button className="toolbar-btn" onClick={onUndo} title="Undo (Ctrl+Z)">
          <span className="tb-icon">↩</span>
        </button>
        <button className="toolbar-btn" onClick={onRedo} title="Redo (Ctrl+Y)">
          <span className="tb-icon">↪</span>
        </button>
      </div>

      <div className="toolbar-separator" />

      <div className="toolbar-group tool-group">
        {TOOLS.map(t => (
          <button
            key={t.id}
            className={`toolbar-btn tool-btn ${tool === t.id ? 'active' : ''}`}
            onClick={() => setTool(t.id)}
            title={`${t.label} (${t.key})`}
          >
            <span className="tb-icon">{t.icon}</span>
          </button>
        ))}
      </div>

      <div className="toolbar-separator" />

      <div className="toolbar-group options-group">
        <button
          className={`toolbar-btn ${appState.lockToolMode ? 'active' : ''}`}
          onClick={() => setAppState(prev => ({ ...prev, lockToolMode: !prev.lockToolMode }))}
          title="Lock tool mode (Q) - Keep tool active after drawing"
        >
          <span className="tb-icon">🔒</span>
        </button>
        <button
          className={`toolbar-btn ${appState.gridEnabled ? 'active' : ''}`}
          onClick={() => setAppState(prev => ({ ...prev, gridEnabled: !prev.gridEnabled }))}
          title="Toggle grid (Ctrl+')"
        >
          <span className="tb-icon">#</span>
        </button>
        <button
          className={`toolbar-btn ${appState.snapToGrid ? 'active' : ''}`}
          onClick={() => setAppState(prev => ({ ...prev, snapToGrid: !prev.snapToGrid }))}
          title="Snap to grid"
          disabled={!appState.gridEnabled}
        >
          <span className="tb-icon">⊞</span>
        </button>
        <button
          className={`toolbar-btn ${appState.zenMode ? 'active' : ''}`}
          onClick={() => setAppState(prev => ({ ...prev, zenMode: !prev.zenMode }))}
          title="Zen mode (Alt+Z)"
        >
          <span className="tb-icon">🧘</span>
        </button>
        <button
          className={`toolbar-btn ${appState.theme === 'dark' ? 'active' : ''}`}
          onClick={() => setAppState(prev => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))}
          title="Toggle dark mode"
        >
          <span className="tb-icon">{appState.theme === 'dark' ? '🌙' : '☀️'}</span>
        </button>
        <button
          className={`toolbar-btn ${appState.showMinimap ? 'active' : ''}`}
          onClick={() => setAppState(prev => ({ ...prev, showMinimap: !prev.showMinimap }))}
          title="Toggle minimap"
        >
          <span className="tb-icon">🗺</span>
        </button>
        <button
          className="toolbar-btn"
          onClick={onLibrary}
          title="Shape library"
        >
          <span className="tb-icon">📚</span>
        </button>
      </div>

      <div className="toolbar-spacer" />

      <div className="toolbar-group help-group">
        <button className="toolbar-btn" onClick={onHelp} title="Keyboard shortcuts (?)">
          <span className="tb-icon">?</span>
        </button>
      </div>
    </div>
  );
}
