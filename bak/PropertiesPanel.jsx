import React from 'react';

const STROKE_COLORS = [
  '#1e1e2e', '#e03131', '#2f9e44', '#1971c2', '#f08c00',
  '#7048e8', '#e64980', '#0c8599', '#ffffff', '#868e96',
];

const FILL_COLORS = [
  'transparent', '#ffc9c9', '#b2f2bb', '#a5d8ff', '#ffec99',
  '#d0bfff', '#fcc2d7', '#99e9f2', '#e9ecef', '#1e1e2e',
];

const STROKE_WIDTHS = [
  { value: 1, label: 'S' },
  { value: 2, label: 'M' },
  { value: 4, label: 'L' },
  { value: 6, label: 'XL' },
];

const STROKE_STYLES = [
  { value: 'solid', label: '——' },
  { value: 'dashed', label: '- -' },
  { value: 'dotted', label: '···' },
];

const FILL_STYLES = [
  { value: 'none', label: 'None' },
  { value: 'hachure', label: 'Hatch' },
  { value: 'cross-hatch', label: 'Cross' },
  { value: 'solid', label: 'Solid' },
];

const FONT_SIZES = [12, 16, 20, 28, 36, 48];
const FONT_FAMILIES = [
  { value: 'Caveat, cursive', label: 'Hand' },
  { value: 'Nunito, sans-serif', label: 'Sans' },
  { value: 'Georgia, serif', label: 'Serif' },
  { value: 'monospace', label: 'Mono' },
];

export default function PropertiesPanel({ appState, setAppState, selectedElements, updateSelected, tool }) {
  const isText = tool === 'text' || selectedElements.some(e => e.type === 'text');
  const hasSelected = selectedElements.length > 0;

  function getVal(key) {
    if (hasSelected) return selectedElements[0][key] ?? appState[key];
    return appState[key];
  }

  function handleChange(key, value) {
    setAppState(s => ({ ...s, [key]: value }));
    if (hasSelected) {
      updateSelected({ [key]: value });
    }
  }

  function handleLayerChange(action) {
    updateSelected({ __layer: action });
  }

  return (
    <div className="properties-panel">
      <div className="prop-title">Properties</div>

      {/* Stroke Color */}
      <div className="prop-section">
        <label className="prop-label">Stroke</label>
        <div className="color-grid">
          {STROKE_COLORS.map(c => (
            <button
              key={c}
              className={`color-swatch ${getVal('strokeColor') === c ? 'active' : ''}`}
              style={{ background: c === 'transparent' ? 'url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAALUlEQVQoU2NkYGD4z8BQDwAEgAF/QualIQAAAABJRU5ErkJggg==")' : c }}
              onClick={() => handleChange('strokeColor', c)}
              title={c}
            />
          ))}
        </div>
        <input
          type="color"
          value={getVal('strokeColor') === 'transparent' ? '#000000' : getVal('strokeColor')}
          onChange={e => handleChange('strokeColor', e.target.value)}
          className="color-picker-input"
          title="Custom stroke color"
        />
      </div>

      {/* Fill Color */}
      <div className="prop-section">
        <label className="prop-label">Fill</label>
        <div className="color-grid">
          {FILL_COLORS.map(c => (
            <button
              key={c}
              className={`color-swatch ${getVal('fillColor') === c ? 'active' : ''}`}
              style={{ background: c === 'transparent' ? 'url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAALUlEQVQoU2NkYGD4z8BQDwAEgAF/QualIQAAAABJRU5ErkJggg==")' : c }}
              onClick={() => handleChange('fillColor', c)}
              title={c === 'transparent' ? 'None' : c}
            />
          ))}
        </div>
        <input
          type="color"
          value={getVal('fillColor') === 'transparent' ? '#ffffff' : getVal('fillColor')}
          onChange={e => handleChange('fillColor', e.target.value)}
          className="color-picker-input"
          title="Custom fill color"
        />
      </div>

      {/* Stroke Width */}
      <div className="prop-section">
        <label className="prop-label">Stroke width</label>
        <div className="row-buttons">
          {STROKE_WIDTHS.map(sw => (
            <button
              key={sw.value}
              className={`small-btn ${getVal('strokeWidth') === sw.value ? 'active' : ''}`}
              onClick={() => handleChange('strokeWidth', sw.value)}
            >{sw.label}</button>
          ))}
        </div>
      </div>

      {/* Stroke Style */}
      <div className="prop-section">
        <label className="prop-label">Stroke style</label>
        <div className="row-buttons">
          {STROKE_STYLES.map(ss => (
            <button
              key={ss.value}
              className={`small-btn mono ${getVal('strokeStyle') === ss.value ? 'active' : ''}`}
              onClick={() => handleChange('strokeStyle', ss.value)}
            >{ss.label}</button>
          ))}
        </div>
      </div>

      {/* Fill Style */}
      <div className="prop-section">
        <label className="prop-label">Fill style</label>
        <div className="row-buttons wrap">
          {FILL_STYLES.map(fs => (
            <button
              key={fs.value}
              className={`small-btn ${getVal('fillStyle') === fs.value ? 'active' : ''}`}
              onClick={() => handleChange('fillStyle', fs.value)}
            >{fs.label}</button>
          ))}
        </div>
      </div>

      {/* Roughness */}
      <div className="prop-section">
        <label className="prop-label">Roughness <span className="prop-val">{getVal('roughness')}</span></label>
        <input
          type="range"
          min={0} max={3} step={0.5}
          value={getVal('roughness')}
          onChange={e => handleChange('roughness', parseFloat(e.target.value))}
          className="slider"
        />
      </div>

      {/* Opacity */}
      <div className="prop-section">
        <label className="prop-label">Opacity <span className="prop-val">{getVal('opacity')}%</span></label>
        <input
          type="range"
          min={10} max={100} step={5}
          value={getVal('opacity')}
          onChange={e => handleChange('opacity', parseInt(e.target.value))}
          className="slider"
        />
      </div>

      {/* Text options */}
      {isText && (
        <>
          <div className="prop-section">
            <label className="prop-label">Font size</label>
            <div className="row-buttons wrap">
              {FONT_SIZES.map(sz => (
                <button
                  key={sz}
                  className={`small-btn ${getVal('fontSize') === sz ? 'active' : ''}`}
                  onClick={() => handleChange('fontSize', sz)}
                >{sz}</button>
              ))}
            </div>
          </div>
          <div className="prop-section">
            <label className="prop-label">Font</label>
            <div className="row-buttons wrap">
              {FONT_FAMILIES.map(ff => (
                <button
                  key={ff.value}
                  className={`small-btn ${getVal('fontFamily') === ff.value ? 'active' : ''}`}
                  style={{ fontFamily: ff.value }}
                  onClick={() => handleChange('fontFamily', ff.value)}
                >{ff.label}</button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Layer controls */}
      {hasSelected && (
        <div className="prop-section">
          <label className="prop-label">Layer</label>
          <div className="row-buttons">
            <button className="small-btn" onClick={() => handleLayerChange('front')} title="Bring to front">↑ Front</button>
            <button className="small-btn" onClick={() => handleLayerChange('back')} title="Send to back">↓ Back</button>
          </div>
        </div>
      )}
    </div>
  );
}
