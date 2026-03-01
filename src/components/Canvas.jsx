import React, { useRef, useEffect, useState, useCallback } from 'react';
import { renderCanvas } from '../utils/rendering.js';
import { hitTest, hitTestAll, hitTestHandle, getElementsInRect, findSnapGuides } from '../utils/geometry.js';
import {
  createElement, updateElement, addPoint,
  moveElement, resizeElement, getResizeHandles, getElementBounds, snapToGrid,
  getTextDimensions, measureTextWidth,
} from '../utils/elements.js';

const HANDLE_SIZE = 8;

export default function Canvas({
  elements, setElements,
  selectedIds, setSelectedIds,
  tool, setTool,
  appState, setAppState,
  viewport, setViewport,
  canvasRef,
  activeTextId, setActiveTextId,
  onContextMenu,
}) {
  const containerRef = useRef(null);
  const stateRef = useRef({
    isDrawing: false,
    isDragging: false,
    isSelecting: false,
    isResizing: false,
    isPanning: false,
    isRotating: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    drawingElement: null,
    origElements: null,
    resizeHandle: null,
    selectionBox: null,
    spaceHeld: false,
    shiftHeld: false,
    altHeld: false,
    tempImageData: null,
    altDragCopied: false,
    rotationCenter: null,
    startAngle: 0,
  });
  const [selectionBox, setSelectionBox] = useState(null);
  const [textEdit, setTextEdit] = useState(null);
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
    if (stateRef.current.isRotating) return 'alias';
    switch (tool) {
      case 'select': return 'default';
      case 'text': return 'text';
      case 'eraser': return 'cell';
      case 'hand': return 'grab';
      default: return 'crosshair';
    }
  }

  const handleMouseDown = useCallback((e) => {
    // If text editor is active, don't handle canvas mouse events
    if (textEdit) return;

    if (e.button === 1) {
      stateRef.current.isPanning = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      return;
    }
    if (e.button !== 0) return;

    const s = stateRef.current;
    s.shiftHeld = e.shiftKey;
    s.altHeld = e.altKey;
    s.altDragCopied = false;

    if (s.spaceHeld || tool === 'hand') {
      s.isPanning = true;
      s.lastX = e.clientX;
      s.lastY = e.clientY;
      return;
    }

    let { x, y } = toWorld(e.clientX, e.clientY);

    // Snap to grid
    if (appState.snapToGrid && appState.gridEnabled) {
      const snapped = snapToGrid(x, y, 20);
      x = snapped.x;
      y = snapped.y;
    }

    s.startX = x; s.startY = y;
    s.lastX = e.clientX; s.lastY = e.clientY;

    if (tool === 'eraser') {
      const hit = elements.findIndex(el => hitTestAll(el, x, y));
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
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const el of selected) {
          const b = getElementBounds(el);
          minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
          maxX = Math.max(maxX, b.x + b.width); maxY = Math.max(maxY, b.y + b.height);
        }
        const pad = 6;
        const bx = minX - pad, by = minY - pad, bw = maxX - minX + pad*2, bh = maxY - minY + pad*2;

        // Rotation handle hit test (circle above top-center)
        const rotCX = bx + bw / 2;
        const rotCY = by - 28 / viewport.zoom;
        const rotR = 8 / viewport.zoom;
        if (Math.hypot(x - rotCX, y - rotCY) < rotR) {
          const anyLocked = selected.some(el => el.locked);
          if (!anyLocked) {
            s.isRotating = true;
            s.rotationCenter = { x: bx + bw / 2, y: by + bh / 2 };
            s.startAngle = Math.atan2(y - s.rotationCenter.y, x - s.rotationCenter.x);
            s.origElements = selected.map(el => ({ ...el }));
            return;
          }
        }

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
          // Check if any selected element is locked
          const anyLocked = selected.some(el => el.locked);
          if (!anyLocked) {
            s.isResizing = true;
            s.resizeHandle = hit;
            s.origElements = selected.map(el => ({ ...el }));
            return;
          }
        }
      }

      // Hit test elements (reverse for top-most first)
      let hitEl = null;
      for (let i = elements.length - 1; i >= 0; i--) {
        if (hitTest(elements[i], x, y)) { hitEl = elements[i]; break; }
      }

      if (hitEl) {
        // If hitting a group, select entire group
        if (hitEl.groupId) {
          const groupIds = elements
            .filter(e => e.groupId === hitEl.groupId)
            .map(e => e.id);
          if (e.shiftKey) {
            setSelectedIds(prev => {
              const allInGroup = groupIds.every(id => prev.includes(id));
              if (allInGroup) return prev.filter(id => !groupIds.includes(id));
              return [...new Set([...prev, ...groupIds])];
            });
          } else {
            setSelectedIds(groupIds);
          }
        } else {
          if (e.shiftKey) {
            setSelectedIds(prev =>
              prev.includes(hitEl.id) ? prev.filter(id => id !== hitEl.id) : [...prev, hitEl.id]
            );
          } else {
            if (!selectedIds.includes(hitEl.id)) setSelectedIds([hitEl.id]);
          }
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
  }, [tool, elements, selectedIds, appState, viewport, setElements, setSelectedIds, setActiveTextId, setTool, textEdit]);

  const handleMouseMove = useCallback((e) => {
    const s = stateRef.current;
    const { zoom } = viewport;

    if (s.isPanning) {
      const dx = e.clientX - s.lastX;
      const dy = e.clientY - s.lastY;
      s.lastX = e.clientX;
      s.lastY = e.clientY;
      setViewport(v => ({ ...v, x: v.x + dx, y: v.y + dy }));
      return;
    }

    let { x, y } = toWorld(e.clientX, e.clientY);

    // Snap to grid
    if (appState.snapToGrid && appState.gridEnabled) {
      const snapped = snapToGrid(x, y, 20);
      x = snapped.x;
      y = snapped.y;
    }

    if (tool === 'eraser' && s.isDrawing) {
      setElements(prev => prev.filter(el => !hitTestAll(el, x, y)));
      return;
    }

    if (s.isResizing && s.origElements && s.resizeHandle) {
      const dx = x - s.startX;
      const dy = y - s.startY;
      setElements(prev => prev.map(el => {
        const orig = s.origElements.find(o => o.id === el.id);
        if (!orig) return el;
        if (!selectedIds.includes(el.id)) return el;
        if (el.locked) return el;
        return resizeElement(el, s.resizeHandle, dx, dy, orig, e.shiftKey);
      }));
      setRenderTick(t => t + 1);
      return;
    }

    if (s.isRotating && s.origElements && s.rotationCenter) {
      const currentAngle = Math.atan2(y - s.rotationCenter.y, x - s.rotationCenter.x);
      let angleDelta = currentAngle - s.startAngle;
      // Snap to 15° increments when shift is held
      if (e.shiftKey) {
        const snap = Math.PI / 12; // 15 degrees
        angleDelta = Math.round(angleDelta / snap) * snap;
      }
      setElements(prev => prev.map(el => {
        const orig = s.origElements.find(o => o.id === el.id);
        if (!orig || !selectedIds.includes(el.id)) return el;
        return { ...el, angle: (orig.angle || 0) + angleDelta };
      }));
      setRenderTick(t => t + 1);
      return;
    }

    if (s.isDragging && s.origElements) {
      // Alt+drag to copy
      if (e.altKey && !s.altDragCopied) {
        s.altDragCopied = true;
        const { nanoid } = window.__nanoid || {};
        // Create copies in place using the original positions
        const copies = s.origElements
          .filter(o => selectedIds.includes(o.id))
          .map(o => ({
            ...o,
            id: Math.random().toString(36).slice(2, 10),
          }));
        setElements(prev => [...prev, ...copies]);
      }

      const dx = x - s.startX;
      const dy = y - s.startY;

      // Smart alignment guides
      if (!appState.snapToGrid) {
        const draggedEls = s.origElements.filter(o => selectedIds.includes(o.id));
        if (draggedEls.length > 0) {
          let minBX = Infinity, minBY = Infinity, maxBX = -Infinity, maxBY = -Infinity;
          draggedEls.forEach(el => {
            const b = getElementBounds(el);
            minBX = Math.min(minBX, b.x + dx);
            minBY = Math.min(minBY, b.y + dy);
            maxBX = Math.max(maxBX, b.x + b.width + dx);
            maxBY = Math.max(maxBY, b.y + b.height + dy);
          });
          const dragBounds = { x: minBX, y: minBY, width: maxBX - minBX, height: maxBY - minBY };
          const { guides } = findSnapGuides(dragBounds, elements, selectedIds);
          if (setAppState) {
            setAppState(prev => ({ ...prev, _guides: guides.length > 0 ? guides : null }));
          }
        }
      }

      setElements(prev => prev.map(el => {
        const orig = s.origElements.find(o => o.id === el.id);
        if (!orig || !selectedIds.includes(el.id)) return el;
        if (el.locked) return el;
        return { ...orig, x: orig.x + dx, y: orig.y + dy };
      }));
      setRenderTick(t => t + 1);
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
      setRenderTick(t => t + 1);
      return;
    }

    if (s.isDrawing && s.drawingElement) {
      if (tool === 'freedraw') {
        s.drawingElement = addPoint(s.drawingElement, x, y);
      } else {
        s.drawingElement = updateElement(s.drawingElement, s.startX, s.startY, x, y, e.shiftKey);
      }
      setRenderTick(t => t + 1);
    }
  }, [tool, viewport, selectedIds, setElements, setViewport, appState, setAppState, elements]);

  const handleMouseUp = useCallback((e) => {
    const s = stateRef.current;

    // Clear guides
    if (setAppState) {
      setAppState(prev => ({ ...prev, _guides: null }));
    }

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

    if (s.isRotating) {
      s.isRotating = false;
      s.origElements = null;
      s.rotationCenter = null;
      return;
    }

    if (s.isDragging) {
      s.isDragging = false;
      s.origElements = null;
      s.altDragCopied = false;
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
        setElements(prev => [...prev, finalized]);
        setSelectedIds([finalized.id]);
        // Only auto-switch to select if lockToolMode is off
        if (!appState.lockToolMode) {
          setTool('select');
        }
      }
      s.drawingElement = null;
      s.isDrawing = false;
    }
  }, [elements, setElements, setSelectedIds, setTool, appState, setAppState]);

  const handleWheel = useCallback((e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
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

  // Touch support
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let lastTouches = null;
    let lastDist = 0;
    let lastCenter = { x: 0, y: 0 };

    function handleTouchStart(e) {
      e.preventDefault();
      if (e.touches.length === 2) {
        // Pinch start
        const [t1, t2] = [e.touches[0], e.touches[1]];
        lastDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        lastCenter = { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
        lastTouches = e.touches;
      } else if (e.touches.length === 1) {
        // Single finger - same as mouse
        const touch = e.touches[0];
        handleMouseDown({ button: 0, clientX: touch.clientX, clientY: touch.clientY, shiftKey: false, altKey: false, preventDefault: () => {} });
      }
    }

    function handleTouchMove(e) {
      e.preventDefault();
      if (e.touches.length === 2) {
        const [t1, t2] = [e.touches[0], e.touches[1]];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const center = { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };

        // Pan
        const dx = center.x - lastCenter.x;
        const dy = center.y - lastCenter.y;

        // Zoom
        const scale = dist / lastDist;

        const rect = canvas.getBoundingClientRect();
        const mx = center.x - rect.left;
        const my = center.y - rect.top;

        setViewport(v => {
          const newZoom = Math.max(0.05, Math.min(20, v.zoom * scale));
          const s = newZoom / v.zoom;
          return {
            zoom: newZoom,
            x: mx - s * (mx - v.x) + dx,
            y: my - s * (my - v.y) + dy,
          };
        });

        lastDist = dist;
        lastCenter = center;
      } else if (e.touches.length === 1) {
        const touch = e.touches[0];
        handleMouseMove({ clientX: touch.clientX, clientY: touch.clientY, shiftKey: false, altKey: false });
      }
    }

    function handleTouchEnd(e) {
      e.preventDefault();
      if (e.touches.length === 0) {
        handleMouseUp({ preventDefault: () => {} });
        lastTouches = null;
      }
    }

    canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
    return () => {
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
    };
  }, [handleMouseDown, handleMouseMove, handleMouseUp, setViewport]);

  // Text editing submit
  const textEditRef = useRef(null);
  textEditRef.current = textEdit;

  function commitText(text) {
    const te = textEditRef.current;
    if (te) {
      if (!text || !text.trim()) {
        // Remove empty text element
        setElements(prev => prev.filter(el => el.id !== te.id));
      } else {
        setElements(prev => prev.map(el => {
          if (el.id !== te.id) return el;
          // If the element already has a meaningful width (was resized), keep it and rewrap
          const existingWidth = el.width && el.width > 30 ? el.width : 0;
          const dims = getTextDimensions(text, el.fontSize, el.fontFamily, existingWidth || undefined);
          const w = existingWidth || dims.width + 4; // small padding
          const h = existingWidth ? dims.height : dims.height;
          return { ...el, text, width: w, height: h };
        }));
      }
      setActiveTextId(null);
      setTextEdit(null);
    }
  }

  // Double-click to edit text
  const handleDblClick = useCallback((e) => {
    const { x, y } = toWorld(e.clientX, e.clientY);
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      if (el.type === 'text' && hitTestAll(el, x, y)) {
        setActiveTextId(el.id);
        setSelectedIds([el.id]);
        setTextEdit({ id: el.id, x: e.clientX, y: e.clientY, text: el.text });
        return;
      }
    }
  }, [elements, viewport, setActiveTextId, setSelectedIds]);

  // Right-click context menu
  const handleContextMenu = useCallback((e) => {
    e.preventDefault();
    const { x, y } = toWorld(e.clientX, e.clientY);

    // Select element under cursor if not selected
    let hitEl = null;
    for (let i = elements.length - 1; i >= 0; i--) {
      if (hitTestAll(elements[i], x, y)) { hitEl = elements[i]; break; }
    }

    if (hitEl && !selectedIds.includes(hitEl.id)) {
      setSelectedIds([hitEl.id]);
    }

    if (onContextMenu) {
      onContextMenu(e.clientX, e.clientY);
    }
  }, [elements, selectedIds, setSelectedIds, onContextMenu]);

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
        onContextMenu={handleContextMenu}
      />
      {/* Text editor overlay */}
      {textEdit && (
        <TextEditor
          textEdit={textEdit}
          appState={appState}
          viewport={viewport}
          onCommit={commitText}
          onCancel={() => {
            const tid = textEdit?.id;
            setElements(prev => prev.filter(el => el.id !== tid || (el.text && el.text.trim())));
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
  const committedRef = useRef(false);

  useEffect(() => {
    // Delay focus slightly to ensure the textarea is mounted
    const timer = setTimeout(() => {
      ref.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  const el = element;
  const canvas = canvasRef.current;
  const rect = canvas?.getBoundingClientRect();
  const { x: vpX, y: vpY, zoom } = viewport;
  const screenX = el ? (el.x * zoom + vpX + (rect?.left || 0)) : textEdit.x;
  const screenY = el ? (el.y * zoom + vpY + (rect?.top || 0)) : textEdit.y;

  function doCommit(val) {
    if (committedRef.current) return;
    committedRef.current = true;
    onCommit(val);
  }

  function handleKeyDown(e) {
    // Stop propagation so keyboard shortcuts don't fire
    e.stopPropagation();
    if (e.key === 'Escape') { onCancel(); return; }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doCommit(text); return; }
  }

  return (
    <textarea
      ref={ref}
      className="text-editor"
      value={text}
      onChange={e => setText(e.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={() => {
        // Small delay to allow clicking commit button etc.
        setTimeout(() => doCommit(text), 100);
      }}
      onMouseDown={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
      style={{
        left: screenX,
        top: screenY,
        fontSize: (el?.fontSize || appState.fontSize) * zoom,
        fontFamily: el?.fontFamily || appState.fontFamily,
        color: el?.strokeColor || appState.strokeColor,
        width: el?.width && el.width > 30 ? el.width * zoom : undefined,
        minWidth: 120,
        minHeight: 40,
        wordBreak: 'break-word',
        whiteSpace: 'pre-wrap',
        overflowWrap: 'break-word',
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
