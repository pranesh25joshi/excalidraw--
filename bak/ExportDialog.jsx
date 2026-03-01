import React, { useState } from 'react';

export default function ExportDialog({ onClose, canvasRef, elements, viewport }) {
  const [format, setFormat] = useState('png');
  const [padding, setPadding] = useState(20);
  const [includeBackground, setIncludeBackground] = useState(true);

  function exportPNG() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'drawing.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    onClose();
  }

  function exportSVG() {
    if (!elements.length) return;
    const svgContent = generateSVG(elements, padding, includeBackground);
    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = 'drawing.svg';
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    onClose();
  }

  async function copyToClipboard() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        onClose();
      } catch {
        exportPNG();
      }
    });
  }

  function handleExport() {
    if (format === 'png') exportPNG();
    else if (format === 'svg') exportSVG();
    else if (format === 'clipboard') copyToClipboard();
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Export</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="prop-section">
          <label className="prop-label">Format</label>
          <div className="row-buttons">
            {[
              { value: 'png', label: 'PNG' },
              { value: 'svg', label: 'SVG' },
              { value: 'clipboard', label: 'Copy PNG' },
            ].map(f => (
              <button
                key={f.value}
                className={`small-btn ${format === f.value ? 'active' : ''}`}
                onClick={() => setFormat(f.value)}
              >{f.label}</button>
            ))}
          </div>
        </div>

        <div className="prop-section">
          <label className="prop-label">Padding <span className="prop-val">{padding}px</span></label>
          <input
            type="range" min={0} max={80} step={4}
            value={padding}
            onChange={e => setPadding(parseInt(e.target.value))}
            className="slider"
          />
        </div>

        <div className="prop-section">
          <label className="prop-label">
            <input
              type="checkbox"
              checked={includeBackground}
              onChange={e => setIncludeBackground(e.target.checked)}
            /> Include background
          </label>
        </div>

        <div className="modal-footer">
          <button className="btn-primary" onClick={handleExport}>Export</button>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

function generateSVG(elements, padding, includeBackground) {
  if (!elements.length) return '<svg xmlns="http://www.w3.org/2000/svg"></svg>';

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of elements) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + (el.width || 0));
    maxY = Math.max(maxY, el.y + (el.height || 0));
  }

  const w = maxX - minX + padding * 2;
  const h = maxY - minY + padding * 2;
  const ox = minX - padding;
  const oy = minY - padding;

  const bg = includeBackground ? `<rect width="${w}" height="${h}" fill="white"/>` : '';
  const shapes = elements.map(el => elementToSVG(el, ox, oy)).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
${bg}
${shapes}
</svg>`;
}

function elementToSVG(el, ox, oy) {
  const stroke = el.strokeColor;
  const fill = el.fillColor === 'transparent' ? 'none' : (el.fillColor || 'none');
  const sw = el.strokeWidth;
  const opacity = el.opacity / 100;
  const dash = el.strokeStyle === 'dashed' ? 'stroke-dasharray="8 8"' : el.strokeStyle === 'dotted' ? 'stroke-dasharray="2 6"' : '';
  const base = `stroke="${stroke}" fill="${fill}" stroke-width="${sw}" opacity="${opacity}" ${dash}`;
  const x = el.x - ox, y = el.y - oy;

  switch (el.type) {
    case 'rectangle':
      return `<rect x="${x}" y="${y}" width="${el.width}" height="${el.height}" ${base}/>`;
    case 'ellipse':
      return `<ellipse cx="${x + el.width/2}" cy="${y + el.height/2}" rx="${el.width/2}" ry="${el.height/2}" ${base}/>`;
    case 'diamond': {
      const cx = x + el.width/2, cy = y + el.height/2;
      return `<polygon points="${cx},${y} ${x+el.width},${cy} ${cx},${y+el.height} ${x},${cy}" ${base}/>`;
    }
    case 'line':
    case 'arrow': {
      if (el.points.length < 2) return '';
      const [p0, p1] = el.points;
      const x1 = el.x - ox + p0[0], y1 = el.y - oy + p0[1];
      const x2 = el.x - ox + p1[0], y2 = el.y - oy + p1[1];
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${base}/>`;
    }
    case 'text': {
      const lines = (el.text || '').split('\n');
      const lh = el.fontSize * 1.4;
      return lines.map((line, i) =>
        `<text x="${x}" y="${y + i * lh + el.fontSize}" font-size="${el.fontSize}" fill="${stroke}" opacity="${opacity}" font-family="${el.fontFamily}">${escapeXML(line)}</text>`
      ).join('\n');
    }
    default:
      return '';
  }
}

function escapeXML(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
