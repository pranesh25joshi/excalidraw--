import React, { useRef, useEffect, useState, useCallback } from 'react';
import { renderCanvas } from '../utils/rendering.js';
import { hitTest, hitTestHandle, getElementsInRect } from '../utils/geometry.js';
import {
  createElement, updateElement, addPoint,
  moveElement, resizeElement, getResizeHandles, getElementBounds,
} from '../utils/elements.js';

const HANDLE_SIZE = 8;

export default function Canvas({
  elements, setElements,
  selectedIds, setSelectedIds,
  tool, setTool,
  appState,
  viewport, setViewport,
  canvasRef,
  activeTextId, setActiveTextId,
}) {
  const containerRef = useRef(null);
  const stateRef = useRef({
    isDrawing: false,
    isDragging: false,
    isSelecting: false,
    isResizing: false,
    isPanning: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    drawingElement: null,
    origElements: null,
    resizeHandle: null,
    selectionBox: null,
    spaceHeld: false,
    tempImageData: null,
  });
  const [selectionBox, setSelectionBox] = useState(null);
  const [textEdit, setTextEdit] = useState(null); // { id, x, y, text }
  const [renderTick, setRenderTick] = useState(0);
  const rafRef = useRef(null);

  // DPR-aware canvas sizing
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
  }, []);

  // Resize observer
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const dpr = window.devicePixelRatio || 1;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
      }
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // Main render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const s = stateRef.current;
      const allElements = s.drawingElement
        ? [...elements, s.drawingElement]
        : elements;
      renderCanvas(canvas, allElements, viewport, selectedIds, s.selectionBox, appState, activeTextId);
    });
  });

  // Convert screen coords to world coords
  function toWorld(clientX, clientY) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const { x: vpX, y: vpY, zoom } = viewport;
    return {
      x: (sx - vpX) / zoom,
      y: (sy - vpY) / zoom,
    };
  }

  // Get cursor style
  function getCursor() {
    if (stateRef.current.spaceHeld || stateRef.current.isPanning) return 'grab';
    switch (tool) {
      case 'select': return 'default';
      case 'text': return 'text';
      case 'eraser': return 'cell';
      default: return 'crosshair';
    }
  }

  const handleMouseDown = useCallback((e) => {
    if (e.button === 1) { // middle mouse - pan
      stateRef.current.isPanning = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      return;
    }
    if (e.button !== 0) return;

    const s = stateRef.current;

    if (s.spaceHeld) {
      s.isPanning = true;
      s.lastX = e.clientX;
      s.lastY = e.clientY;
      return;
    }

    const { x, y } = toWorld(e.clientX, e.clientY);
    s.startX = x; s.startY = y;
    s.lastX = e.clientX; s.lastY = e.clientY;

    if (tool === 'eraser') {
      // Erase on click
      const hit = elements.findIndex(el => hitTest(el, x, y));
      if (hit !== -1) {
        const newEls = elements.filter((_, i) => i !== hit);
        setElements(newEls);
      }
      s.isDrawing = true;
      return;
    }

    if (tool === 'select') {
      // Check selected handles first
      if (selectedIds.length > 0) {
        const selected = elements.filter(el => selectedIds.includes(el.id));
        // Compute combined bounds for handles
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const el of selected) {
          const b = getElementBounds(el);
          minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
          maxX = Math.max(maxX, b.x + b.width); maxY = Math.max(maxY, b.y + b.height);
        }
        const pad = 6;
        const bx = minX - pad, by = minY - pad, bw = maxX - minX + pad*2, bh = maxY - minY + pad*2;
        const handles = [
          { id: 'nw', x: bx - HANDLE_SIZE/2,         y: by - HANDLE_SIZE/2 },
          { id: 'n',  x: bx + bw/2 - HANDLE_SIZE/2,  y: by - HANDLE_SIZE/2 },
          { id: 'ne', x: bx + bw - HANDLE_SIZE/2,     y: by - HANDLE_SIZE/2 },
          { id: 'e',  x: bx + bw - HANDLE_SIZE/2,     y: by + bh/2 - HANDLE_SIZE/2 },
          { id: 'se', x: bx + bw - HANDLE_SIZE/2,     y: by + bh - HANDLE_SIZE/2 },
          { id: 's',  x: bx + bw/2 - HANDLE_SIZE/2,  y: by + bh - HANDLE_SIZE/2 },
          { id: 'sw', x: bx - HANDLE_SIZE/2,         y: by + bh - HANDLE_SIZE/2 },
          { id: 'w',  x: bx - HANDLE_SIZE/2,         y: by + bh/2 - HANDLE_SIZE/2 },
        ];
        const hit = hitTestHandle(handles, x, y);
        if (hit) {
          s.isResizing = true;
          s.resizeHandle = hit;
          s.origElements = elements.filter(el => selectedIds.includes(el.id)).map(el => ({ ...el }));
          return;
        }
      }

      // Hit test elements (reverse for top-most first)
      let hitEl = null;
      for (let i = elements.length - 1; i >= 0; i--) {
        if (hitTest(elements[i], x, y)) { hitEl = elements[i]; break; }
      }

      if (hitEl) {
        if (e.shiftKey) {
          setSelectedIds(prev =>
            prev.includes(hitEl.id) ? prev.filter(id => id !== hitEl.id) : [...prev, hitEl.id]
          );
        } else {
          if (!selectedIds.includes(hitEl.id)) setSelectedIds([hitEl.id]);
        }
        s.isDragging = true;
        s.origElements = elements.map(el => ({ ...el }));
      } else {
        if (!e.shiftKey) setSelectedIds([]);
        s.isSelecting = true;
        s.selectionBox = { x, y, width: 0, height: 0 };
        setSelectionBox({ x, y, width: 0, height: 0 });
      }
      return;
    }

    if (tool === 'text') {
      // Start text editing at click
      const newEl = createElement('text', x, y, appState);
      newEl.text = '';
      newEl.width = 200;
      newEl.height = appState.fontSize * 1.4;
      setElements(prev => [...prev, newEl]);
      setSelectedIds([newEl.id]);
      setActiveTextId(newEl.id);
      const screenPos = { x: e.clientX, y: e.clientY };
      setTextEdit({ id: newEl.id, x: screenPos.x, y: screenPos.y, text: '' });
      return;
    }

    if (tool === 'image' && s.tempImageData) {
      const newEl = createElement('image', x, y, appState);
      newEl.width = 200;
      newEl.height = 150;
      newEl.imageData = s.tempImageData;
      newEl._img = loadImage(s.tempImageData);
      setElements(prev => [...prev, newEl]);
      setSelectedIds([newEl.id]);
      s.tempImageData = null;
      setTool('select');
      return;
    }

    // Drawing tool
    const newEl = createElement(tool, x, y, appState);
    s.drawingElement = newEl;
    s.isDrawing = true;
  }, [tool, elements, selectedIds, appState, viewport, setElements, setSelectedIds, setActiveTextId, setTool]);

  const handleMouseMove = useCallback((e) => {
    const s = stateRef.current;
    const { zoom, x: vpX, y: vpY } = viewport;

    if (s.isPanning) {
      const dx = e.clientX - s.lastX;
      const dy = e.clientY - s.lastY;
      s.lastX = e.clientX;
      s.lastY = e.clientY;
      setViewport(v => ({ ...v, x: v.x + dx, y: v.y + dy }));
      return;
    }

    const { x, y } = toWorld(e.clientX, e.clientY);

    if (tool === 'eraser' && s.isDrawing) {
      setElements(prev => prev.filter(el => !hitTest(el, x, y)));
      return;
    }

    if (s.isResizing && s.origElements && s.resizeHandle) {
      const dx = x - s.startX;
      const dy = y - s.startY;
      setElements(prev => prev.map(el => {
        const orig = s.origElements.find(o => o.id === el.id);
        if (!orig) return el;
        if (!selectedIds.includes(el.id)) return el;
        return resizeElement(el, s.resizeHandle, dx, dy, orig);
      }));
      return;
    }

    if (s.isDragging && s.origElements) {
      const dx = x - s.startX;
      const dy = y - s.startY;
      setElements(prev => prev.map(el => {
        const orig = s.origElements.find(o => o.id === el.id);
        if (!orig || !selectedIds.includes(el.id)) return el;
        return { ...orig, x: orig.x + dx, y: orig.y + dy };
      }));
      return;
    }

    if (s.isSelecting) {
      const box = {
        x: Math.min(s.startX, x),
        y: Math.min(s.startY, y),
        width: Math.abs(x - s.startX),
        height: Math.abs(y - s.startY),
      };
      s.selectionBox = box;
      setSelectionBox({ ...box });
      return;
    }

    if (s.isDrawing && s.drawingElement) {
      if (tool === 'freedraw') {
        s.drawingElement = addPoint(s.drawingElement, x, y);
      } else {
        s.drawingElement = updateElement(s.drawingElement, s.startX, s.startY, x, y);
      }
      // Force re-render so the in-progress shape is drawn live
      setRenderTick(t => t + 1);
    }
  }, [tool, viewport, selectedIds, setElements, setViewport]);

  const handleMouseUp = useCallback((e) => {
    const s = stateRef.current;

    if (s.isPanning) {
      s.isPanning = false;
      return;
    }

    if (s.isResizing) {
      s.isResizing = false;
      s.origElements = null;
      s.resizeHandle = null;
      return;
    }

    if (s.isDragging) {
      s.isDragging = false;
      s.origElements = null;
      return;
    }

    if (s.isSelecting) {
      const box = s.selectionBox;
      if (box && (Math.abs(box.width) > 4 || Math.abs(box.height) > 4)) {
        const inBox = getElementsInRect(elements, box.x, box.y, box.width, box.height);
        setSelectedIds(inBox.map(el => el.id));
      }
      s.isSelecting = false;
      s.selectionBox = null;
      setSelectionBox(null);
      return;
    }

    if (s.isDrawing && s.drawingElement) {
      const el = s.drawingElement;
      if (
        (el.type === 'rectangle' || el.type === 'ellipse' || el.type === 'diamond') &&
        el.width < 3 && el.height < 3
      ) {
        // Too small, ignore
      } else if ((el.type === 'line' || el.type === 'arrow') && el.points.length < 2) {
        // Incomplete
      } else if (el.type === 'freedraw' && el.points.length < 2) {
        // Not enough points
      } else {
        const finalized = { ...el };
        setElements(prev => {
          const newEls = [...prev, finalized];
          return newEls;
        });
        setSelectedIds([finalized.id]);
        setTool('select'); // auto-switch to select after drawing
      }
      s.drawingElement = null;
      s.isDrawing = false;
    }
  }, [elements, setElements, setSelectedIds, setTool]);

  const handleWheel = useCallback((e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      // Zoom
      const delta = -e.deltaY * 0.001;
      const factor = Math.exp(delta * 2);
      const canvas = canvasRef.current;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      setViewport(v => {
        const newZoom = Math.max(0.05, Math.min(20, v.zoom * factor));
        const scale = newZoom / v.zoom;
        return {
          zoom: newZoom,
          x: mx - scale * (mx - v.x),
          y: my - scale * (my - v.y),
        };
      });
    } else {
      // Pan
      setViewport(v => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    }
  }, [setViewport]);

  // Space key for pan
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        stateRef.current.spaceHeld = true;
      }
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') stateRef.current.spaceHeld = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); };
  }, []);

  // Wheel event (non-passive)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  // Text editing submit
  function commitText(text) {
    if (textEdit) {
      setElements(prev => prev.map(el => {
        if (el.id !== textEdit.id) return el;
        if (!text.trim()) return null;
        const lines = text.split('\n');
        const w = Math.max(...lines.map(l => l.length)) * el.fontSize * 0.6;
        const h = lines.length * el.fontSize * 1.4;
        return { ...el, text, width: w, height: h };
      }).filter(Boolean));
      setActiveTextId(null);
      setTextEdit(null);
    }
  }

  // Double-click to edit text
  const handleDblClick = useCallback((e) => {
    const { x, y } = toWorld(e.clientX, e.clientY);
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      if (el.type === 'text' && hitTest(el, x, y)) {
        setActiveTextId(el.id);
        setSelectedIds([el.id]);
        setTextEdit({ id: el.id, x: e.clientX, y: e.clientY, text: el.text });
        return;
      }
    }
  }, [elements, viewport, setActiveTextId, setSelectedIds]);

  // Image upload handler
  useEffect(() => {
    const handler = (e) => {
      const data = e.detail;
      stateRef.current.tempImageData = data;
      setTool('image');
    };
    window.addEventListener('image-upload', handler);
    return () => window.removeEventListener('image-upload', handler);
  }, [setTool]);

  const cursor = getCursor();

  return (
    <div ref={containerRef} className="canvas-container" style={{ cursor }}>
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDoubleClick={handleDblClick}
      />
      {/* Text editor overlay */}
      {textEdit && (
        <TextEditor
          textEdit={textEdit}
          appState={appState}
          viewport={viewport}
          onCommit={commitText}
          onCancel={() => {
            setElements(prev => prev.filter(el => el.id !== textEdit.id));
            setActiveTextId(null);
            setTextEdit(null);
          }}
          canvasRef={canvasRef}
          element={elements.find(e => e.id === textEdit?.id)}
        />
      )}
    </div>
  );
}

function TextEditor({ textEdit, appState, viewport, onCommit, onCancel, canvasRef, element }) {
  const [text, setText] = useState(element?.text || '');
  const ref = useRef(null);

  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);

  const el = element;
  const canvas = canvasRef.current;
  const rect = canvas?.getBoundingClientRect();
  const { x: vpX, y: vpY, zoom } = viewport;
  const screenX = el ? (el.x * zoom + vpX + (rect?.left || 0)) : textEdit.x;
  const screenY = el ? (el.y * zoom + vpY + (rect?.top || 0)) : textEdit.y;

  function handleKeyDown(e) {
    if (e.key === 'Escape') { onCancel(); return; }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onCommit(text); return; }
  }

  return (
    <textarea
      ref={ref}
      className="text-editor"
      value={text}
      onChange={e => setText(e.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={() => onCommit(text)}
      style={{
        left: screenX,
        top: screenY,
        fontSize: (el?.fontSize || appState.fontSize) * zoom,
        fontFamily: el?.fontFamily || appState.fontFamily,
        color: el?.strokeColor || appState.strokeColor,
        minWidth: 120,
        minHeight: 40,
      }}
      placeholder="Type here... (Enter to confirm, Shift+Enter for new line)"
    />
  );
}

function loadImage(src) {
  const img = new Image();
  img.src = src;
  return img;
}
