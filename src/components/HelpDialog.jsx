import React from 'react';

const SHORTCUTS = [
  { category: 'Tools', items: [
    { keys: 'V / 1', desc: 'Select' },
    { keys: 'R / 2', desc: 'Rectangle' },
    { keys: 'E / 3', desc: 'Ellipse' },
    { keys: 'D / 4', desc: 'Diamond' },
    { keys: 'L / 5', desc: 'Line' },
    { keys: 'A / 6', desc: 'Arrow' },
    { keys: 'P / 7', desc: 'Freedraw / Pen' },
    { keys: 'T / 8', desc: 'Text' },
    { keys: 'X', desc: 'Eraser' },
    { keys: 'H', desc: 'Hand (pan)' },
  ]},
  { category: 'Actions', items: [
    { keys: 'Ctrl+Z', desc: 'Undo' },
    { keys: 'Ctrl+Shift+Z / Ctrl+Y', desc: 'Redo' },
    { keys: 'Ctrl+C', desc: 'Copy selected' },
    { keys: 'Ctrl+V', desc: 'Paste' },
    { keys: 'Ctrl+D', desc: 'Duplicate' },
    { keys: 'Ctrl+A', desc: 'Select all' },
    { keys: 'Delete / Backspace', desc: 'Delete selected' },
    { keys: 'Ctrl+G', desc: 'Group' },
    { keys: 'Ctrl+Shift+G', desc: 'Ungroup' },
    { keys: 'Ctrl+L', desc: 'Lock / Unlock' },
  ]},
  { category: 'View', items: [
    { keys: 'Ctrl+= / Scroll Up', desc: 'Zoom in' },
    { keys: 'Ctrl+- / Scroll Down', desc: 'Zoom out' },
    { keys: 'Ctrl+0', desc: 'Reset zoom' },
    { keys: 'Space + Drag', desc: 'Pan canvas' },
    { keys: "Ctrl+'", desc: 'Toggle grid' },
    { keys: 'Alt+Z', desc: 'Toggle zen mode' },
  ]},
  { category: 'Drawing', items: [
    { keys: 'Shift (while drawing)', desc: 'Constrain shape / snap angles' },
    { keys: 'Alt + Drag', desc: 'Duplicate by dragging' },
    { keys: 'Q', desc: 'Lock tool mode (keep tool active)' },
  ]},
  { category: 'File', items: [
    { keys: 'Ctrl+S', desc: 'Save to file' },
    { keys: 'Ctrl+O', desc: 'Open file' },
    { keys: 'Ctrl+Shift+E', desc: 'Export dialog' },
  ]},
];

export default function HelpDialog({ onClose }) {
  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog help-dialog" onClick={e => e.stopPropagation()}>
        <div className="dialog-header">
          <h2>Keyboard Shortcuts</h2>
          <button className="dialog-close" onClick={onClose}>✕</button>
        </div>
        <div className="help-content">
          {SHORTCUTS.map((group) => (
            <div key={group.category} className="shortcut-group">
              <h3>{group.category}</h3>
              <div className="shortcut-list">
                {group.items.map((item, i) => (
                  <div key={i} className="shortcut-row">
                    <span className="shortcut-keys">{item.keys}</span>
                    <span className="shortcut-desc">{item.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
