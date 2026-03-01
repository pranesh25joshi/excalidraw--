import React, { useState, useRef, useEffect } from 'react';
import { renderCanvas } from '../utils/rendering.js';
import { getElementBounds } from '../utils/elements.js';

export default function ExportDialog({ elements, selectedIds = [], appState, viewport, canvasRef: origCanvasRef, onClose }) {
  const [format, setFormat] = useState('png');
  const [scale, setScale] = useState(2);
  const [transparent, setTransparent] = useState(false);
  const [padding, setPadding] = useState(20);
  const [selectionOnly, setSelectionOnly] = useState(selectedIds.length > 0);
  const previewRef = useRef(null);

  const hasSelection = selectedIds.length > 0;
  const exportElements = selectionOnly && hasSelection
    ? elements.filter(el => selectedIds.includes(el.id))
    : elements;

  // Compute bounding box of export elements
  function getBounds() {
    if (exportElements.length === 0) return { x: 0, y: 0, width: 400, height: 300 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    exportElements.forEach(el => {
      const b = getElementBounds(el);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    });
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  // Render preview
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const bounds = getBounds();
    const p = padding;
    const pw = 400;
    const ratio = (bounds.width + p*2) / (bounds.height + p*2);
    const ph = Math.min(300, pw / ratio);
    canvas.width = pw * 2;
    canvas.height = ph * 2;
    canvas.style.width = pw + 'px';
    canvas.style.height = ph + 'px';

    const previewZoom = Math.min(pw / (bounds.width + p*2), ph / (bounds.height + p*2));
    const vp = {
      x: -(bounds.x - p) * previewZoom,
      y: -(bounds.y - p) * previewZoom,
      zoom: previewZoom,
    };
    const previewAppState = { ...appState, gridEnabled: false, _guides: null };
    if (transparent) {
      previewAppState.canvasBackground = 'transparent';
    }
    renderCanvas(canvas, exportElements, vp, [], null, previewAppState);
  }, [exportElements, padding, transparent, appState]);

  function exportImage() {
    const bounds = getBounds();
    const p = padding;
    const w = (bounds.width + p*2) * scale;
    const h = (bounds.height + p*2) * scale;

    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;

    const exportZoom = scale;
    const vp = {
      x: -(bounds.x - p) * exportZoom,
      y: -(bounds.y - p) * exportZoom,
      zoom: exportZoom,
    };

    const exportAppState = { ...appState, gridEnabled: false, _guides: null };
    if (transparent) {
      exportAppState.canvasBackground = 'transparent';
    }
    renderCanvas(offscreen, exportElements, vp, [], null, exportAppState);

    if (format === 'png') {
      offscreen.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'drawing.png';
        a.click();
        URL.revokeObjectURL(url);
      });
    } else if (format === 'svg') {
      exportSVG(bounds, p);
    } else if (format === 'json') {
      exportJSON();
    }
    onClose();
  }

  function exportSVG(bounds, p) {
    const w = bounds.width + p*2;
    const h = bounds.height + p*2;
    // Simple SVG export - render to canvas then embed as image
    // For a true SVG export we'd need to convert elements to SVG paths
    const offscreen = document.createElement('canvas');
    offscreen.width = w * 2;
    offscreen.height = h * 2;
    const vp = { x: -(bounds.x - p) * 2, y: -(bounds.y - p) * 2, zoom: 2 };
    const exportAppState = { ...appState, gridEnabled: false, _guides: null };
    if (transparent) exportAppState.canvasBackground = 'transparent';
    renderCanvas(offscreen, exportElements, vp, [], null, exportAppState);

    const dataUrl = offscreen.toDataURL('image/png');
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <image width="${w}" height="${h}" xlink:href="${dataUrl}"/>
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'drawing.svg';
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportJSON() {
    const data = { type: 'excalidraw', version: 2, elements: exportElements, appState: {} };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'drawing.excalidraw';
    a.click();
    URL.revokeObjectURL(url);
  }

  function copyToClipboard() {
    const bounds = getBounds();
    const p = padding;
    const w = (bounds.width + p*2) * scale;
    const h = (bounds.height + p*2) * scale;
    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    const vp = { x: -(bounds.x - p) * scale, y: -(bounds.y - p) * scale, zoom: scale };
    const exportAppState = { ...appState, gridEnabled: false, _guides: null };
    if (transparent) exportAppState.canvasBackground = 'transparent';
    renderCanvas(offscreen, exportElements, vp, [], null, exportAppState);
    offscreen.toBlob(blob => {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).catch(() => {});
    });
  }

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog export-dialog" onClick={e => e.stopPropagation()}>
        <div className="dialog-header">
          <h2>Export</h2>
          <button className="dialog-close" onClick={onClose}>✕</button>
        </div>

        <div className="export-preview">
          <canvas ref={previewRef} />
        </div>

        <div className="export-options">
          {hasSelection && (
            <div className="export-row">
              <label>
                <input
                  type="checkbox"
                  checked={selectionOnly}
                  onChange={e => setSelectionOnly(e.target.checked)}
                />
                Export selected elements only ({selectedIds.length})
              </label>
            </div>
          )}

          <div className="export-row">
            <label>Format</label>
            <div className="btn-row">
              {['png', 'svg', 'json'].map(f => (
                <button
                  key={f}
                  className={`prop-btn ${format === f ? 'active' : ''}`}
                  onClick={() => setFormat(f)}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {format !== 'json' && (
            <>
              <div className="export-row">
                <label>Scale</label>
                <div className="btn-row">
                  {[1, 2, 3, 4].map(s => (
                    <button
                      key={s}
                      className={`prop-btn ${scale === s ? 'active' : ''}`}
                      onClick={() => setScale(s)}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="export-row">
                <label>
                  <input
                    type="checkbox"
                    checked={transparent}
                    onChange={e => setTransparent(e.target.checked)}
                  />
                  Transparent background
                </label>
              </div>

              <div className="export-row">
                <label>Padding</label>
                <input
                  type="range"
                  min={0} max={100} step={10}
                  value={padding}
                  onChange={e => setPadding(parseInt(e.target.value))}
                />
                <span>{padding}px</span>
              </div>
            </>
          )}
        </div>

        <div className="export-actions">
          <button className="btn btn-primary" onClick={exportImage}>
            {format === 'json' ? 'Save JSON' : `Export ${format.toUpperCase()}`}
          </button>
          {format === 'png' && (
            <button className="btn btn-secondary" onClick={copyToClipboard}>
              Copy to clipboard
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
