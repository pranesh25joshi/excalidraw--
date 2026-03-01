import React, { useState, useCallback, useRef, useEffect } from 'react';
import Canvas from './components/Canvas.jsx';
import Toolbar from './components/Toolbar.jsx';
import PropertiesPanel from './components/PropertiesPanel.jsx';
import ExportDialog from './components/ExportDialog.jsx';
import ZoomControls from './components/ZoomControls.jsx';
import ContextMenu from './components/ContextMenu.jsx';
import HelpDialog from './components/HelpDialog.jsx';
import StatusBar from './components/StatusBar.jsx';
import Minimap from './components/Minimap.jsx';
import LibraryPanel from './components/LibraryPanel.jsx';
import useHistory from './hooks/useHistory.js';
import useKeyboard from './hooks/useKeyboard.js';
import {
  DEFAULT_APP_STATE, alignElements, distributeElements, flipElements,
  bringForward, sendBackward, getElementBounds, createElement,
} from './utils/elements.js';

const AUTOSAVE_KEY = 'excalidraw_pp_scene';
const AUTOSAVE_INTERVAL = 3000;

function loadFromStorage() {
  try {
    const data = JSON.parse(localStorage.getItem(AUTOSAVE_KEY));
    if (data && Array.isArray(data.elements)) {
      return {
        elements: data.elements,
        appState: { ...DEFAULT_APP_STATE, ...data.appState },
        viewport: data.viewport || { x: 0, y: 0, zoom: 1 },
      };
    }
  } catch {}
  return null;
}

export default function App() {
  const saved = useRef(loadFromStorage());

  const [elements, setElements, undo, redo, checkpoint] = useHistory(saved.current?.elements || []);
  const [selectedIds, setSelectedIds] = useState([]);
  const [tool, setTool] = useState('select');
  const [appState, setAppState] = useState(saved.current?.appState || { ...DEFAULT_APP_STATE });
  const [viewport, setViewport] = useState(saved.current?.viewport || { x: 0, y: 0, zoom: 1 });
  const [showExport, setShowExport] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [activeTextId, setActiveTextId] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const canvasRef = useRef(null);

  // Wrap setElements to auto-checkpoint for undo
  const setElementsWithHistory = useCallback((updater) => {
    setElements(updater);
    // Debounced checkpoint handled within the hook
  }, [setElements]);

  // Auto-save to localStorage
  useEffect(() => {
    const timer = setInterval(() => {
      const data = {
        elements: elements,
        appState: {
          strokeColor: appState.strokeColor,
          fillColor: appState.fillColor,
          strokeWidth: appState.strokeWidth,
          roughness: appState.roughness,
          opacity: appState.opacity,
          fontSize: appState.fontSize,
          fontFamily: appState.fontFamily,
          fillStyle: appState.fillStyle,
          strokeStyle: appState.strokeStyle,
          gridEnabled: appState.gridEnabled,
          snapToGrid: appState.snapToGrid,
          borderRadius: appState.borderRadius,
          zenMode: appState.zenMode,
          lockToolMode: appState.lockToolMode,
          theme: appState.theme,
          showMinimap: appState.showMinimap,
        },
        viewport,
      };
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(data));
    }, AUTOSAVE_INTERVAL);
    return () => clearInterval(timer);
  }, [elements, appState, viewport]);

  // Save file handler
  const saveToFile = useCallback(() => {
    const data = { type: 'excalidraw', version: 2, elements, appState: {} };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'drawing.excalidraw';
    a.click();
    URL.revokeObjectURL(url);
  }, [elements]);

  // Load file handler
  const loadFromFile = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.excalidraw,.json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);
          if (data.elements) {
            setElements(data.elements);
            setSelectedIds([]);
            checkpoint();
          }
        } catch {}
      };
      reader.readAsText(file);
    };
    input.click();
  }, [setElements, checkpoint]);

  // Clipboard ops
  const clipboardRef = useRef([]);

  const copySelected = useCallback(() => {
    const copied = elements.filter(el => selectedIds.includes(el.id));
    clipboardRef.current = copied;
    try {
      navigator.clipboard.writeText(JSON.stringify(copied)).catch(() => {});
    } catch {}
  }, [elements, selectedIds]);

  const pasteClipboard = useCallback(() => {
    const items = clipboardRef.current;
    if (!items || items.length === 0) return;
    const copies = items.map(el => ({
      ...el,
      id: Math.random().toString(36).slice(2, 10),
      x: el.x + 20,
      y: el.y + 20,
      groupId: null,
    }));
    setElements(prev => [...prev, ...copies]);
    setSelectedIds(copies.map(c => c.id));
    checkpoint();
  }, [setElements, checkpoint]);

  const duplicateSelected = useCallback(() => {
    const sel = elements.filter(el => selectedIds.includes(el.id));
    if (sel.length === 0) return;
    const copies = sel.map(el => ({
      ...el,
      id: Math.random().toString(36).slice(2, 10),
      x: el.x + 20,
      y: el.y + 20,
    }));
    setElements(prev => [...prev, ...copies]);
    setSelectedIds(copies.map(c => c.id));
    checkpoint();
  }, [elements, selectedIds, setElements, checkpoint]);

  const deleteSelected = useCallback(() => {
    setElements(prev => prev.filter(el => !selectedIds.includes(el.id)));
    setSelectedIds([]);
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  const selectAll = useCallback(() => {
    setSelectedIds(elements.map(e => e.id));
  }, [elements]);

  // Group / Ungroup
  const groupSelected = useCallback(() => {
    if (selectedIds.length < 2) return;
    const gid = Math.random().toString(36).slice(2, 10);
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, groupId: gid } : el
    ));
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  const ungroupSelected = useCallback(() => {
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, groupId: null } : el
    ));
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  // Lock / Unlock
  const toggleLock = useCallback(() => {
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, locked: !el.locked } : el
    ));
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  // Bring to front / Send to back
  const bringToFront = useCallback(() => {
    setElements(prev => {
      const sel = prev.filter(el => selectedIds.includes(el.id));
      const rest = prev.filter(el => !selectedIds.includes(el.id));
      return [...rest, ...sel];
    });
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  const sendToBack = useCallback(() => {
    setElements(prev => {
      const sel = prev.filter(el => selectedIds.includes(el.id));
      const rest = prev.filter(el => !selectedIds.includes(el.id));
      return [...sel, ...rest];
    });
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  // Bring forward / Send backward (one step)
  const bringForwardHandler = useCallback(() => {
    setElements(prev => bringForward(prev, selectedIds));
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  const sendBackwardHandler = useCallback(() => {
    setElements(prev => sendBackward(prev, selectedIds));
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  // Clear canvas
  const clearCanvas = useCallback(() => {
    if (elements.length === 0) return;
    if (!window.confirm('Clear the entire canvas? This cannot be undone.')) return;
    setElements([]);
    setSelectedIds([]);
    checkpoint();
  }, [elements, setElements, setSelectedIds, checkpoint]);

  // Fit to content zoom
  const fitToContent = useCallback(() => {
    if (elements.length === 0) { setViewport({ x: 0, y: 0, zoom: 1 }); return; }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const el of elements) {
      const b = getElementBounds(el);
      minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width); maxY = Math.max(maxY, b.y + b.height);
    }
    const padding = 60;
    const sceneW = maxX - minX + padding * 2;
    const sceneH = maxY - minY + padding * 2;
    const zoom = Math.min(rect.width / sceneW, rect.height / sceneH, 2);
    const vpX = (rect.width - sceneW * zoom) / 2 - (minX - padding) * zoom;
    const vpY = (rect.height - sceneH * zoom) / 2 - (minY - padding) * zoom;
    setViewport({ x: vpX, y: vpY, zoom });
  }, [elements, canvasRef, setViewport]);

  // Alignment
  const handleAlign = useCallback((direction) => {
    setElements(prev => alignElements(prev, selectedIds, direction));
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  const handleDistribute = useCallback((direction) => {
    setElements(prev => distributeElements(prev, selectedIds, direction));
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  // Flip
  const handleFlip = useCallback((dir) => {
    setElements(prev => flipElements(prev, selectedIds, dir));
    checkpoint();
  }, [selectedIds, setElements, checkpoint]);

  // Keyboard shortcuts
  useKeyboard({
    tool, setTool,
    undo, redo,
    deleteSelected,
    selectAll,
    copySelected,
    pasteClipboard,
    duplicateSelected,
    groupSelected,
    ungroupSelected,
    toggleLock,
    bringToFront,
    sendToBack,
    saveToFile,
    loadFromFile,
    showExport: () => setShowExport(true),
    showHelp: () => setShowHelp(true),
    appState, setAppState,
    activeTextId,
  });

  // Checkpoint on mouse up or after element creation
  const handleSetElements = useCallback((updater) => {
    setElements(updater);
  }, [setElements]);

  // Wrap tool change - unselect when choosing draw tools
  const handleToolChange = useCallback((t) => {
    setTool(t);
    if (t !== 'select') {
      setSelectedIds([]);
    }
  }, []);

  // Context menu handler
  const handleContextMenu = useCallback((cx, cy) => {
    setContextMenu({ x: cx, y: cy });
  }, []);

  const handleCloseContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  // Checkpoint after mouse up
  useEffect(() => {
    const handleMouseUp = () => {
      // Delay checkpoint briefly so elements settle
      setTimeout(() => checkpoint(), 50);
    };
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, [checkpoint]);

  // Image paste support
  useEffect(() => {
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          const reader = new FileReader();
          reader.onload = (ev) => {
            window.dispatchEvent(new CustomEvent('image-upload', { detail: ev.target.result }));
          };
          reader.readAsDataURL(file);
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  // Drag-drop image/file support
  useEffect(() => {
    const handleDragOver = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; };
    const handleDrop = (e) => {
      e.preventDefault();
      const files = e.dataTransfer?.files;
      if (!files || files.length === 0) return;
      for (const file of files) {
        if (file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onload = (ev) => {
            window.dispatchEvent(new CustomEvent('image-upload', { detail: ev.target.result }));
          };
          reader.readAsDataURL(file);
        } else if (file.name.endsWith('.excalidraw') || file.name.endsWith('.json')) {
          const reader = new FileReader();
          reader.onload = (ev) => {
            try {
              const data = JSON.parse(ev.target.result);
              if (data.elements) {
                setElements(data.elements);
                setSelectedIds([]);
                checkpoint();
              }
            } catch {}
          };
          reader.readAsText(file);
        }
      }
    };
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);
    return () => { window.removeEventListener('dragover', handleDragOver); window.removeEventListener('drop', handleDrop); };
  }, [setElements, setSelectedIds, checkpoint]);

  // Library insert handler
  const handleInsertLibrary = useCallback((templateElements) => {
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const centerX = rect ? (-viewport.x + rect.width / 2) / viewport.zoom : 200;
    const centerY = rect ? (-viewport.y + rect.height / 2) / viewport.zoom : 200;
    const newEls = templateElements.map(tmpl => {
      const el = createElement(tmpl.type, centerX + (tmpl.x || 0), centerY + (tmpl.y || 0), {
        ...appState,
        strokeColor: tmpl.strokeColor || appState.strokeColor,
        fillColor: tmpl.fillColor || appState.fillColor,
        strokeWidth: tmpl.strokeWidth || appState.strokeWidth,
        roughness: tmpl.roughness ?? appState.roughness,
        opacity: tmpl.opacity ?? appState.opacity,
        fillStyle: tmpl.fillStyle || appState.fillStyle,
        strokeStyle: tmpl.strokeStyle || appState.strokeStyle,
        borderRadius: tmpl.borderRadius ?? appState.borderRadius,
        fontSize: tmpl.fontSize || appState.fontSize,
        fontFamily: tmpl.fontFamily || appState.fontFamily,
      });
      if (tmpl.width) el.width = tmpl.width;
      if (tmpl.height) el.height = tmpl.height;
      if (tmpl.text) el.text = tmpl.text;
      if (tmpl.textAlign) el.textAlign = tmpl.textAlign;
      if (tmpl.points) el.points = tmpl.points;
      if (tmpl.endArrowhead) el.endArrowhead = tmpl.endArrowhead;
      if (tmpl.startArrowhead) el.startArrowhead = tmpl.startArrowhead;
      return el;
    });
    setElements(prev => [...prev, ...newEls]);
    setSelectedIds(newEls.map(e => e.id));
    checkpoint();
  }, [appState, viewport, canvasRef, setElements, setSelectedIds, checkpoint]);

  const [showLibrary, setShowLibrary] = useState(false);

  return (
    <div className={`app ${appState.zenMode ? 'zen-mode' : ''} ${appState.theme === 'dark' ? 'dark-theme' : ''}`}>
      {!appState.zenMode && (
        <Toolbar
          tool={tool}
          setTool={handleToolChange}
          appState={appState}
          setAppState={setAppState}
          onSave={saveToFile}
          onLoad={loadFromFile}
          onExport={() => setShowExport(true)}
          onHelp={() => setShowHelp(true)}
          onUndo={undo}
          onRedo={redo}
          onClear={clearCanvas}
          onLibrary={() => setShowLibrary(prev => !prev)}
        />
      )}

      <div className="main-area">
        {!appState.zenMode && (
          <PropertiesPanel
            elements={elements}
            selectedIds={selectedIds}
            setElements={handleSetElements}
            appState={appState}
            setAppState={setAppState}
            onAlign={handleAlign}
            onDistribute={handleDistribute}
            onFlip={handleFlip}
            onGroup={groupSelected}
            onUngroup={ungroupSelected}
            onLock={toggleLock}
            onBringToFront={bringToFront}
            onSendToBack={sendToBack}
            onBringForward={bringForwardHandler}
            onSendBackward={sendBackwardHandler}
            onCheckpoint={checkpoint}
          />
        )}

        <Canvas
          elements={elements}
          setElements={handleSetElements}
          selectedIds={selectedIds}
          setSelectedIds={setSelectedIds}
          tool={tool}
          setTool={setTool}
          appState={appState}
          setAppState={setAppState}
          viewport={viewport}
          setViewport={setViewport}
          canvasRef={canvasRef}
          activeTextId={activeTextId}
          setActiveTextId={setActiveTextId}
          onContextMenu={handleContextMenu}
        />

        {!appState.zenMode && (
          <ZoomControls
            viewport={viewport}
            setViewport={setViewport}
            onFitToContent={fitToContent}
          />
        )}

        {appState.showMinimap && (
          <Minimap
            elements={elements}
            viewport={viewport}
            setViewport={setViewport}
            appState={appState}
            canvasRef={canvasRef}
          />
        )}

        {showLibrary && (
          <LibraryPanel
            onInsert={handleInsertLibrary}
            onClose={() => setShowLibrary(false)}
          />
        )}
      </div>

      {!appState.zenMode && (
        <StatusBar
          elements={elements}
          selectedIds={selectedIds}
          viewport={viewport}
          appState={appState}
        />
      )}

      {showExport && (
        <ExportDialog
          elements={elements}
          selectedIds={selectedIds}
          appState={appState}
          viewport={viewport}
          canvasRef={canvasRef}
          onClose={() => setShowExport(false)}
        />
      )}

      {showHelp && <HelpDialog onClose={() => setShowHelp(false)} />}

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          selectedIds={selectedIds}
          elements={elements}
          setElements={handleSetElements}
          setSelectedIds={setSelectedIds}
          onClose={handleCloseContextMenu}
          appState={appState}
        />
      )}

      {/* Zen mode toggle */}
      {appState.zenMode && (
        <button
          className="zen-exit-btn"
          onClick={() => setAppState(prev => ({ ...prev, zenMode: false }))}
          title="Exit Zen Mode (Alt+Z)"
        >
          ✕
        </button>
      )}
    </div>
  );
}
