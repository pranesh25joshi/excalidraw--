import React from 'react';

const TOOLS = [
  { id: 'select',    key: 'V',  label: 'Select',    icon: '⊹' },
  { id: 'rectangle', key: 'R',  label: 'Rectangle', icon: '▭' },
  { id: 'ellipse',   key: 'E',  label: 'Ellipse',   icon: '○' },
  { id: 'diamond',   key: 'D',  label: 'Diamond',   icon: '◇' },
  { id: 'line',      key: 'L',  label: 'Line',      icon: '╱' },
  { id: 'arrow',     key: 'A',  label: 'Arrow',     icon: '→' },
  { id: 'freedraw',  key: 'P',  label: 'Pencil',    icon: '✏' },
  { id: 'text',      key: 'T',  label: 'Text',       icon: 'T' },
  { id: 'image',     key: 'I',  label: 'Image',     icon: '🖼' },
  { id: 'eraser',    key: 'X',  label: 'Eraser',    icon: '⌫' },
];

export default function Toolbar({ tool, setTool, appState, setAppState, onImageUpload }) {
  const fileRef = React.useRef();

  function handleToolClick(id) {
    if (id === 'image') {
      fileRef.current.click();
      return;
    }
    setTool(id);
  }

  function handleFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      onImageUpload(ev.target.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  return (
    <div className="toolbar">
      <div className="toolbar-title">✏ Draw++</div>
      <div className="toolbar-tools">
        {TOOLS.map(t => (
          <button
            key={t.id}
            className={`tool-btn ${tool === t.id ? 'active' : ''}`}
            onClick={() => handleToolClick(t.id)}
            title={`${t.label} (${t.key})`}
          >
            <span className="tool-icon">{t.icon}</span>
            <span className="tool-label">{t.label}</span>
          </button>
        ))}
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-section">
        <label className="section-label">Theme</label>
        <div className="row-buttons">
          <button
            className={`small-btn ${appState.theme === 'light' ? 'active' : ''}`}
            onClick={() => setAppState(s => ({ ...s, theme: 'light' }))}
          >☀ Light</button>
          <button
            className={`small-btn ${appState.theme === 'dark' ? 'active' : ''}`}
            onClick={() => setAppState(s => ({ ...s, theme: 'dark' }))}
          >☾ Dark</button>
        </div>
      </div>

      <div className="toolbar-section">
        <label className="section-label">
          <input
            type="checkbox"
            checked={appState.gridEnabled}
            onChange={e => setAppState(s => ({ ...s, gridEnabled: e.target.checked }))}
          />
          {' '}Grid
        </label>
      </div>

      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
    </div>
  );
}
