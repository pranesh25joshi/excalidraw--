import React from 'react';
import { getElementBounds } from '../utils/elements.js';

const COLORS = [
  '#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00',
  '#9c36b5', '#0c8599', '#e8590c', '#ffffff', '#868e96',
];

const FILL_COLORS = [
  'transparent', '#ffc9c9', '#b2f2bb', '#a5d8ff', '#ffec99',
  '#d0bfff', '#99e9f2', '#ffd8a8', '#ffffff', '#e9ecef',
];

export default function PropertiesPanel({
  elements, selectedIds, setElements, appState, setAppState,
  onAlign, onDistribute, onFlip, onGroup, onUngroup, onLock,
  onBringToFront, onSendToBack, onBringForward, onSendBackward, onCheckpoint
}) {
  const selectedEls = elements.filter(el => selectedIds.includes(el.id));
  const sel = selectedEls.length === 1 ? selectedEls[0] : null;
  const multiSelect = selectedEls.length > 1;
  const hasSelection = selectedEls.length > 0;
  const anyLocked = selectedEls.some(e => e.locked);
  const anyGrouped = selectedEls.some(e => e.groupId);

  function updateProp(prop, value) {
    if (hasSelection) {
      setElements(prev => prev.map(el =>
        selectedIds.includes(el.id) ? { ...el, [prop]: value } : el
      ));
      onCheckpoint?.();
    } else {
      setAppState(prev => ({ ...prev, [prop]: value }));
    }
  }

  function updateAppProp(prop, value) {
    setAppState(prev => ({ ...prev, [prop]: value }));
  }

  const currentStroke = sel?.strokeColor || appState.strokeColor;
  const currentBg = sel?.fillColor || appState.fillColor;
  const currentWidth = sel?.strokeWidth || appState.strokeWidth;
  const currentRoughness = sel?.roughness ?? appState.roughness;
  const currentOpacity = sel?.opacity ?? appState.opacity;
  const currentFillStyle = sel?.fillStyle || appState.fillStyle;
  const currentStrokeStyle = sel?.strokeStyle || appState.strokeStyle;
  const currentBorderRadius = sel?.borderRadius ?? appState.borderRadius;

  return (
    <div className="properties-panel">
      {/* Stroke color */}
      <div className="prop-section">
        <label>Stroke</label>
        <div className="color-grid">
          {COLORS.map(c => (
            <button
              key={c}
              className={`color-swatch ${c === currentStroke ? 'active' : ''}`}
              style={{ backgroundColor: c, border: c === '#ffffff' ? '1px solid #ccc' : 'none' }}
              onClick={() => updateProp('strokeColor', c)}
            />
          ))}
          <input
            type="color"
            className="color-picker-input"
            value={currentStroke}
            onChange={e => updateProp('strokeColor', e.target.value)}
          />
        </div>
      </div>

      {/* Fill color */}
      <div className="prop-section">
        <label>Background</label>
        <div className="color-grid">
          {FILL_COLORS.map(c => (
            <button
              key={c}
              className={`color-swatch ${c === currentBg ? 'active' : ''}`}
              style={{
                backgroundColor: c === 'transparent' ? '#fff' : c,
                border: c === 'transparent' ? '2px dashed #ccc' : (c === '#ffffff' ? '1px solid #ccc' : 'none'),
              }}
              onClick={() => updateProp('fillColor', c)}
            />
          ))}
          <input
            type="color"
            className="color-picker-input"
            value={currentBg === 'transparent' ? '#ffffff' : currentBg}
            onChange={e => updateProp('fillColor', e.target.value)}
          />
        </div>
      </div>

      {/* Fill style */}
      <div className="prop-section">
        <label>Fill</label>
        <div className="btn-row">
          {['solid', 'hachure', 'cross-hatch', 'zigzag'].map(s => (
            <button
              key={s}
              className={`prop-btn ${currentFillStyle === s ? 'active' : ''}`}
              onClick={() => updateProp('fillStyle', s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Stroke width */}
      <div className="prop-section">
        <label>Stroke width</label>
        <div className="btn-row">
          {[1, 2, 4, 6].map(w => (
            <button
              key={w}
              className={`prop-btn ${currentWidth === w ? 'active' : ''}`}
              onClick={() => updateProp('strokeWidth', w)}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      {/* Stroke style */}
      <div className="prop-section">
        <label>Stroke style</label>
        <div className="btn-row">
          {['solid', 'dashed', 'dotted'].map(s => (
            <button
              key={s}
              className={`prop-btn ${currentStrokeStyle === s ? 'active' : ''}`}
              onClick={() => updateProp('strokeStyle', s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Roughness */}
      <div className="prop-section">
        <label>Roughness</label>
        <input
          type="range"
          className="prop-slider"
          min={0} max={3} step={0.5}
          value={currentRoughness}
          onChange={e => updateProp('roughness', parseFloat(e.target.value))}
        />
        <span className="prop-value">{currentRoughness}</span>
      </div>

      {/* Opacity */}
      <div className="prop-section">
        <label>Opacity</label>
        <input
          type="range"
          className="prop-slider"
          min={0} max={100} step={5}
          value={currentOpacity}
          onChange={e => updateProp('opacity', parseInt(e.target.value))}
        />
        <span className="prop-value">{currentOpacity}%</span>
      </div>

      {/* Border radius (for rectangles) */}
      {(!sel || sel?.type === 'rectangle') && (
        <div className="prop-section">
          <label>Corner radius</label>
          <input
            type="range"
            className="prop-slider"
            min={0} max={50} step={2}
            value={currentBorderRadius}
            onChange={e => updateProp('borderRadius', parseInt(e.target.value))}
          />
          <span className="prop-value">{currentBorderRadius}px</span>
        </div>
      )}

      {/* Text properties */}
      {sel?.type === 'text' && (
        <>
          <div className="prop-section">
            <label>Font size</label>
            <div className="btn-row">
              {[16, 20, 28, 36, 48, 64].map(s => (
                <button
                  key={s}
                  className={`prop-btn ${sel.fontSize === s ? 'active' : ''}`}
                  onClick={() => updateProp('fontSize', s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="prop-section">
            <label>Font family</label>
            <div className="btn-row">
              {['Virgil', 'Helvetica', 'Cascadia', 'monospace'].map(f => (
                <button
                  key={f}
                  className={`prop-btn ${sel.fontFamily === f ? 'active' : ''}`}
                  onClick={() => updateProp('fontFamily', f)}
                  style={{ fontFamily: f }}
                >
                  {f === 'Virgil' ? 'Hand' : f === 'Helvetica' ? 'Sans' : f === 'Cascadia' ? 'Code' : 'Mono'}
                </button>
              ))}
            </div>
          </div>
          <div className="prop-section">
            <label>Text align</label>
            <div className="btn-row">
              {['left', 'center', 'right'].map(a => (
                <button
                  key={a}
                  className={`prop-btn ${(sel.textAlign || 'left') === a ? 'active' : ''}`}
                  onClick={() => updateProp('textAlign', a)}
                >
                  {a === 'left' ? '⫷' : a === 'center' ? '☰' : '⫸'}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Arrow properties */}
      {(sel?.type === 'arrow') && (
        <div className="prop-section">
          <label>Arrowhead</label>
          <div className="btn-row">
            <label className="mini-label">End:</label>
            {['arrow', 'triangle', 'dot', null].map((t, i) => (
              <button
                key={i}
                className={`prop-btn ${sel.endArrowhead === t ? 'active' : ''}`}
                onClick={() => updateProp('endArrowhead', t)}
              >
                {t === 'arrow' ? '→' : t === 'triangle' ? '▶' : t === 'dot' ? '●' : '—'}
              </button>
            ))}
          </div>
          <div className="btn-row" style={{ marginTop: 4 }}>
            <label className="mini-label">Start:</label>
            {['arrow', 'triangle', 'dot', null].map((t, i) => (
              <button
                key={i}
                className={`prop-btn ${sel.startArrowhead === t ? 'active' : ''}`}
                onClick={() => updateProp('startArrowhead', t)}
              >
                {t === 'arrow' ? '←' : t === 'triangle' ? '◀' : t === 'dot' ? '●' : '—'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Multi-select alignment */}
      {multiSelect && (
        <div className="prop-section">
          <label>Align</label>
          <div className="btn-row">
            <button className="prop-btn" onClick={() => onAlign('left')} title="Align left">⫷</button>
            <button className="prop-btn" onClick={() => onAlign('center-h')} title="Align center horizontally">⊞</button>
            <button className="prop-btn" onClick={() => onAlign('right')} title="Align right">⫸</button>
            <button className="prop-btn" onClick={() => onAlign('top')} title="Align top">⊤</button>
            <button className="prop-btn" onClick={() => onAlign('center-v')} title="Align center vertically">⊟</button>
            <button className="prop-btn" onClick={() => onAlign('bottom')} title="Align bottom">⊥</button>
          </div>
          <div className="btn-row" style={{ marginTop: 4 }}>
            <button className="prop-btn" onClick={() => onDistribute('horizontal')} title="Distribute horizontally">⇔</button>
            <button className="prop-btn" onClick={() => onDistribute('vertical')} title="Distribute vertically">⇕</button>
          </div>
        </div>
      )}

      {/* Actions */}
      {hasSelection && (
        <div className="prop-section">
          <label>Actions</label>
          <div className="btn-row action-btns">
            <button className="prop-btn" onClick={onFlip && (() => onFlip('horizontal'))} title="Flip horizontally">↔</button>
            <button className="prop-btn" onClick={onFlip && (() => onFlip('vertical'))} title="Flip vertically">↕</button>
            <button className="prop-btn" onClick={onBringToFront} title="Bring to front">⤒</button>
            <button className="prop-btn" onClick={onBringForward} title="Bring forward">↑</button>
            <button className="prop-btn" onClick={onSendBackward} title="Send backward">↓</button>
            <button className="prop-btn" onClick={onSendToBack} title="Send to back">⤓</button>
          </div>
          <div className="btn-row action-btns" style={{ marginTop: 4 }}>
            <button className={`prop-btn ${anyLocked ? 'active' : ''}`} onClick={onLock} title="Lock/Unlock">
              {anyLocked ? '🔒' : '🔓'}
            </button>
            {multiSelect && (
              <button className="prop-btn" onClick={onGroup} title="Group (Ctrl+G)">Group</button>
            )}
            {anyGrouped && (
              <button className="prop-btn" onClick={onUngroup} title="Ungroup (Ctrl+Shift+G)">Ungroup</button>
            )}
          </div>
        </div>
      )}

      {/* Rotation */}
      {hasSelection && (
        <div className="prop-section">
          <label>Rotation</label>
          <div className="btn-row" style={{ alignItems: 'center' }}>
            <input
              type="range"
              className="prop-slider"
              min={0} max={360} step={5}
              value={Math.round(((sel?.angle || 0) * 180 / Math.PI) % 360)}
              onChange={e => {
                const degrees = parseInt(e.target.value);
                const radians = degrees * Math.PI / 180;
                updateProp('angle', radians);
              }}
            />
            <span className="prop-value">{Math.round(((sel?.angle || 0) * 180 / Math.PI) % 360)}°</span>
          </div>
          <div className="btn-row" style={{ marginTop: 4 }}>
            <button className="prop-btn" onClick={() => updateProp('angle', 0)}>0°</button>
            <button className="prop-btn" onClick={() => updateProp('angle', Math.PI / 4)}>45°</button>
            <button className="prop-btn" onClick={() => updateProp('angle', Math.PI / 2)}>90°</button>
            <button className="prop-btn" onClick={() => updateProp('angle', Math.PI)}>180°</button>
          </div>
        </div>
      )}

      {/* Element Link */}
      {sel && (
        <div className="prop-section">
          <label>Link (URL)</label>
          <input
            type="text"
            className="prop-input"
            placeholder="https://..."
            value={sel.link || ''}
            onChange={e => updateProp('link', e.target.value)}
          />
          {sel.link && (
            <a href={sel.link} target="_blank" rel="noopener noreferrer" className="prop-link">
              Open link ↗
            </a>
          )}
        </div>
      )}

      {/* Element info */}
      {sel && (
        <div className="prop-section prop-info">
          <label>Info</label>
          <div className="info-grid">
            <span>Type</span><span>{sel.type}</span>
            <span>X</span><span>{Math.round(sel.x)}</span>
            <span>Y</span><span>{Math.round(sel.y)}</span>
            {sel.width != null && <><span>W</span><span>{Math.round(Math.abs(sel.width))}</span></>}
            {sel.height != null && <><span>H</span><span>{Math.round(Math.abs(sel.height))}</span></>}
            {sel.locked && <><span>Locked</span><span>Yes</span></>}
            {sel.groupId && <><span>Group</span><span>{sel.groupId.slice(0,4)}</span></>}
          </div>
        </div>
      )}
    </div>
  );
}
