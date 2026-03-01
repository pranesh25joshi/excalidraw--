import React, { useState, useRef, useCallback } from 'react';
import Canvas from './components/Canvas.jsx';
import Toolbar from './components/Toolbar.jsx';
import PropertiesPanel from './components/PropertiesPanel.jsx';
import ZoomControls from './components/ZoomControls.jsx';
import ExportDialog from './components/ExportDialog.jsx';
import { useHistory } from './hooks/useHistory.js';
import { useKeyboard } from './hooks/useKeyboard.js';
import { DEFAULT_APP_STATE } from './utils/elements.js';
import { nanoid } from 'nanoid';

export default function App() {
  const [elements, setElements] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [tool, setTool] = useState('select');
  const [appState, setAppState] = useState(DEFAULT_APP_STATE);
  const [viewport, setViewport] = useState({ x: 0, y: 0, zoom: 1 });
  const [showExport, setShowExport] = useState(false);
  const [activeTextId, setActiveTextId] = useState(null);
  const canvasRef = useRef(null);
  const clipboardRef = useRef([]);

  const history = useHistory([]);

  // Push to history when elements change (from user actions)
  const commitElements = useCallback((newElements) => {
    setElements(newElements);
    history.push(newElements);
  }, [history]);

  // Wrap setElements to also push history on finalized operations
  // For drawing, selection operations - handled in Canvas via setElements
  // We'll patch setElements to record history on mouse up

  const selectedElements = elements.filter(e => selectedIds.includes(e.id));

  function updateSelected(changes) {
    if (changes.__layer) {
      const action = changes.__layer;
      setElements(prev => {
        const others = prev.filter(e => !selectedIds.includes(e.id));
        const sel = prev.filter(e => selectedIds.includes(e.id));
        if (action === 'front') return [...others, ...sel];
        if (action === 'back') return [...sel, ...others];
        return prev;
      });
      return;
    }
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, ...changes } : el
    ));
  }

  function deleteSelected() {
    setElements(prev => {
      const newEls = prev.filter(e => !selectedIds.includes(e.id));
      history.push(newEls);
      return newEls;
    });
    setSelectedIds([]);
  }

  function copySelected(cut = false) {
    const sel = elements.filter(e => selectedIds.includes(e.id));
    clipboardRef.current = sel.map(e => ({ ...e }));
    if (cut) deleteSelected();
  }

  function pasteElements() {
    if (!clipboardRef.current.length) return;
    const offset = 20;
    const pasted = clipboardRef.current.map(el => ({
      ...el,
      id: nanoid(),
      x: el.x + offset,
      y: el.y + offset,
    }));
    clipboardRef.current = pasted.map(e => ({ ...e })); // so next paste offsets again
    setElements(prev => {
      const newEls = [...prev, ...pasted];
      history.push(newEls);
      return newEls;
    });
    setSelectedIds(pasted.map(e => e.id));
  }

  function duplicateSelected() {
    copySelected(false);
    pasteElements();
  }

  function selectAll() {
    setSelectedIds(elements.map(e => e.id));
  }

  function undo() {
    const prev = history.undo();
    if (prev !== null) {
      setElements(prev);
      setSelectedIds([]);
    }
  }

  function redo() {
    const next = history.redo();
    if (next !== null) {
      setElements(next);
      setSelectedIds([]);
    }
  }

  function resetView() {
    setViewport({ x: 0, y: 0, zoom: 1 });
  }

  function handleImageUpload(dataUrl) {
    window.dispatchEvent(new CustomEvent('image-upload', { detail: dataUrl }));
  }

  useKeyboard({
    setTool,
    undo,
    redo,
    deleteSelected,
    copySelected,
    pasteElements,
    duplicateSelected,
    selectAll,
    elements,
  });

  // Auto-push history when setElements is called from Canvas
  // We intercept via a wrapper
  function setElementsWithHistory(updater) {
    setElements(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      // Push to history lazily (next frame) to avoid excessive entries
      return next;
    });
  }

  const isDark = appState.theme === 'dark';

  return (
    <div className={`app ${isDark ? 'dark' : 'light'}`}>
      {/* Top bar */}
      <div className="topbar">
        <div className="topbar-left">
          <span className="app-title">✏ Draw++</span>
        </div>
        <div className="topbar-center">
          <button className="topbar-btn" onClick={undo} disabled={!history.canUndo} title="Undo (Ctrl+Z)">↩ Undo</button>
          <button className="topbar-btn" onClick={redo} disabled={!history.canRedo} title="Redo (Ctrl+Y)">↪ Redo</button>
          <div className="topbar-divider" />
          <button className="topbar-btn" onClick={deleteSelected} disabled={!selectedIds.length} title="Delete selected">🗑 Delete</button>
          <button className="topbar-btn" onClick={duplicateSelected} disabled={!selectedIds.length} title="Duplicate (Ctrl+D)">⧉ Duplicate</button>
          <div className="topbar-divider" />
          <button className="topbar-btn" onClick={() => {
            if (window.confirm('Clear all elements?')) {
              setElements([]);
              setSelectedIds([]);
              history.push([]);
            }
          }}>✕ Clear all</button>
        </div>
        <div className="topbar-right">
          <button className="topbar-btn export-btn" onClick={() => setShowExport(true)}>↑ Export</button>
        </div>
      </div>

      <div className="workspace">
        {/* Left toolbar */}
        <Toolbar
          tool={tool}
          setTool={setTool}
          appState={appState}
          setAppState={setAppState}
          onImageUpload={handleImageUpload}
        />

        {/* Canvas */}
        <Canvas
          elements={elements}
          setElements={setElementsWithHistory}
          selectedIds={selectedIds}
          setSelectedIds={setSelectedIds}
          tool={tool}
          setTool={setTool}
          appState={appState}
          viewport={viewport}
          setViewport={setViewport}
          canvasRef={canvasRef}
          activeTextId={activeTextId}
          setActiveTextId={setActiveTextId}
        />

        {/* Right properties panel */}
        <PropertiesPanel
          appState={appState}
          setAppState={setAppState}
          selectedElements={selectedElements}
          updateSelected={updateSelected}
          tool={tool}
        />
      </div>

      {/* Bottom zoom controls */}
      <ZoomControls
        zoom={viewport.zoom}
        setZoom={(updater) => setViewport(v => ({
          ...v,
          zoom: typeof updater === 'function' ? updater(v.zoom) : updater,
        }))}
        resetView={resetView}
      />

      {/* Keyboard shortcuts hint */}
      <div className="shortcuts-hint">
        V=Select R=Rect E=Ellipse D=Diamond L=Line A=Arrow P=Pencil T=Text X=Eraser | Ctrl+Z Undo | Ctrl+C/V Copy/Paste | Space+Drag Pan
      </div>

      {/* Export dialog */}
      {showExport && (
        <ExportDialog
          onClose={() => setShowExport(false)}
          canvasRef={canvasRef}
          elements={elements}
          viewport={viewport}
        />
      )}
    </div>
  );
}
