import React from 'react';

export default function ContextMenu({ x, y, selectedIds, elements, setElements, setSelectedIds, onClose, appState }) {
  const selectedEls = elements.filter(el => selectedIds.includes(el.id));
  const hasSelection = selectedEls.length > 0;
  const anyLocked = selectedEls.some(el => el.locked);
  const anyUnlocked = selectedEls.some(el => !el.locked);
  const anyGrouped = selectedEls.some(el => el.groupId);

  function duplicate() {
    if (!hasSelection) return;
    const copies = selectedEls.map(el => ({
      ...el,
      id: Math.random().toString(36).slice(2, 10),
      x: el.x + 20,
      y: el.y + 20,
      groupId: null,
    }));
    setElements(prev => [...prev, ...copies]);
    setSelectedIds(copies.map(c => c.id));
    onClose();
  }

  function deleteSelected() {
    setElements(prev => prev.filter(el => !selectedIds.includes(el.id)));
    setSelectedIds([]);
    onClose();
  }

  function bringToFront() {
    setElements(prev => {
      const selected = prev.filter(el => selectedIds.includes(el.id));
      const rest = prev.filter(el => !selectedIds.includes(el.id));
      return [...rest, ...selected];
    });
    onClose();
  }

  function sendToBack() {
    setElements(prev => {
      const selected = prev.filter(el => selectedIds.includes(el.id));
      const rest = prev.filter(el => !selectedIds.includes(el.id));
      return [...selected, ...rest];
    });
    onClose();
  }

  function lockToggle() {
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, locked: !el.locked } : el
    ));
    onClose();
  }

  function group() {
    if (selectedEls.length < 2) return;
    const gid = Math.random().toString(36).slice(2, 10);
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, groupId: gid } : el
    ));
    onClose();
  }

  function ungroup() {
    setElements(prev => prev.map(el =>
      selectedIds.includes(el.id) ? { ...el, groupId: null } : el
    ));
    onClose();
  }

  function copyToClipboard() {
    const data = JSON.stringify(selectedEls);
    navigator.clipboard.writeText(data).catch(() => {});
    onClose();
  }

  function flipH() {
    setElements(prev => {
      if (selectedIds.length === 0) return prev;
      const sel = prev.filter(el => selectedIds.includes(el.id));
      const minX = Math.min(...sel.map(el => el.x));
      const maxX = Math.max(...sel.map(el => el.x + (el.width || 0)));
      return prev.map(el => {
        if (!selectedIds.includes(el.id)) return el;
        return { ...el, x: maxX - (el.x - minX) - (el.width || 0) };
      });
    });
    onClose();
  }

  function flipV() {
    setElements(prev => {
      if (selectedIds.length === 0) return prev;
      const sel = prev.filter(el => selectedIds.includes(el.id));
      const minY = Math.min(...sel.map(el => el.y));
      const maxY = Math.max(...sel.map(el => el.y + (el.height || 0)));
      return prev.map(el => {
        if (!selectedIds.includes(el.id)) return el;
        return { ...el, y: maxY - (el.y - minY) - (el.height || 0) };
      });
    });
    onClose();
  }

  function selectAll() {
    setSelectedIds(elements.map(e => e.id));
    onClose();
  }

  const items = [];

  if (hasSelection) {
    items.push({ label: 'Copy', shortcut: 'Ctrl+C', action: copyToClipboard });
    items.push({ label: 'Duplicate', shortcut: 'Ctrl+D', action: duplicate });
    items.push(null); // separator
    items.push({ label: 'Bring to front', shortcut: 'Ctrl+]', action: bringToFront });
    items.push({ label: 'Bring forward', action: () => {
      setElements(prev => {
        const result = [...prev];
        for (let i = result.length - 2; i >= 0; i--) {
          if (selectedIds.includes(result[i].id) && !selectedIds.includes(result[i + 1]?.id)) {
            [result[i], result[i + 1]] = [result[i + 1], result[i]];
          }
        }
        return result;
      });
      onClose();
    }});
    items.push({ label: 'Send backward', action: () => {
      setElements(prev => {
        const result = [...prev];
        for (let i = 1; i < result.length; i++) {
          if (selectedIds.includes(result[i].id) && !selectedIds.includes(result[i - 1]?.id)) {
            [result[i], result[i - 1]] = [result[i - 1], result[i]];
          }
        }
        return result;
      });
      onClose();
    }});
    items.push({ label: 'Send to back', shortcut: 'Ctrl+[', action: sendToBack });
    items.push(null);
    items.push({ label: anyLocked ? 'Unlock' : 'Lock', action: lockToggle });
    if (selectedEls.length >= 2) {
      items.push({ label: 'Group', shortcut: 'Ctrl+G', action: group });
    }
    if (anyGrouped) {
      items.push({ label: 'Ungroup', shortcut: 'Ctrl+Shift+G', action: ungroup });
    }
    items.push(null);
    items.push({ label: 'Flip horizontal', action: flipH });
    items.push({ label: 'Flip vertical', action: flipV });
    items.push(null);
    items.push({ label: 'Delete', shortcut: 'Del', action: deleteSelected, danger: true });
  } else {
    items.push({ label: 'Select all', shortcut: 'Ctrl+A', action: selectAll });
  }

  return (
    <>
      <div className="context-menu-overlay" onClick={onClose} />
      <div className="context-menu" style={{ left: x, top: y }}>
        {items.map((item, i) => {
          if (!item) return <div key={i} className="context-menu-separator" />;
          return (
            <button
              key={i}
              className={`context-menu-item ${item.danger ? 'danger' : ''}`}
              onClick={item.action}
            >
              <span>{item.label}</span>
              {item.shortcut && <span className="shortcut">{item.shortcut}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}
