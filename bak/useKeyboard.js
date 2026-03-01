import { useEffect } from 'react';

const TOOL_KEYS = {
  'v': 'select', '1': 'select',
  'r': 'rectangle', '2': 'rectangle',
  'e': 'ellipse', '3': 'ellipse',
  'd': 'diamond', '4': 'diamond',
  'l': 'line', '5': 'line',
  'a': 'arrow', '6': 'arrow',
  'p': 'freedraw', '7': 'freedraw',
  't': 'text', '8': 'text',
  'x': 'eraser', '9': 'eraser',
  'i': 'image',
};

export function useKeyboard({ setTool, undo, redo, deleteSelected, copySelected, pasteElements, duplicateSelected, selectAll, elements }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;

      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl && e.key === 'z') { e.preventDefault(); undo(); return; }
      if (ctrl && (e.key === 'y' || (e.shiftKey && e.key === 'Z'))) { e.preventDefault(); redo(); return; }
      if (ctrl && e.key === 'c') { e.preventDefault(); copySelected(); return; }
      if (ctrl && e.key === 'x') { e.preventDefault(); copySelected(true); return; }
      if (ctrl && e.key === 'v') { e.preventDefault(); pasteElements(); return; }
      if (ctrl && e.key === 'd') { e.preventDefault(); duplicateSelected(); return; }
      if (ctrl && e.key === 'a') { e.preventDefault(); selectAll(); return; }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (tag !== 'input' && tag !== 'textarea') {
          deleteSelected();
        }
        return;
      }
      if (e.key === 'Escape') { setTool('select'); return; }

      const key = e.key.toLowerCase();
      if (!ctrl && TOOL_KEYS[key]) {
        e.preventDefault();
        setTool(TOOL_KEYS[key]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setTool, undo, redo, deleteSelected, copySelected, pasteElements, duplicateSelected, selectAll, elements]);
}
