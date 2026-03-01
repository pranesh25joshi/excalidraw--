import { useEffect } from 'react';

export default function useKeyboard({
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
  showExport,
  showHelp,
  appState, setAppState,
  activeTextId,
}) {
  useEffect(() => {
    function handleKeyDown(e) {
      // Don't handle keys when editing text
      if (activeTextId) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      // Also check if a text-editor class element is focused
      if (document.activeElement?.classList?.contains('text-editor')) return;

      const ctrl = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;
      const key = e.key.toLowerCase();

      // Ctrl combos
      if (ctrl) {
        switch (key) {
          case 'z':
            e.preventDefault();
            if (shift) redo?.(); else undo?.();
            return;
          case 'y':
            e.preventDefault();
            redo?.();
            return;
          case 'c':
            e.preventDefault();
            copySelected?.();
            return;
          case 'v':
            e.preventDefault();
            pasteClipboard?.();
            return;
          case 'd':
            e.preventDefault();
            duplicateSelected?.();
            return;
          case 'a':
            e.preventDefault();
            selectAll?.();
            return;
          case 'g':
            e.preventDefault();
            if (shift) ungroupSelected?.(); else groupSelected?.();
            return;
          case 'l':
            e.preventDefault();
            toggleLock?.();
            return;
          case ']':
            e.preventDefault();
            bringToFront?.();
            return;
          case '[':
            e.preventDefault();
            sendToBack?.();
            return;
          case 's':
            e.preventDefault();
            saveToFile?.();
            return;
          case 'o':
            e.preventDefault();
            loadFromFile?.();
            return;
          case 'e':
            if (shift) { e.preventDefault(); showExport?.(); }
            return;
          case '=':
          case '+':
            e.preventDefault();
            // Zoom in handled by canvas wheel
            return;
          case '-':
            e.preventDefault();
            // Zoom out handled by canvas wheel
            return;
          case '0':
            e.preventDefault();
            // Reset zoom
            return;
          case "'":
            e.preventDefault();
            setAppState?.(prev => ({ ...prev, gridEnabled: !prev.gridEnabled }));
            return;
        }
        return;
      }

      // Alt combos
      if (e.altKey) {
        if (key === 'z') {
          e.preventDefault();
          setAppState?.(prev => ({ ...prev, zenMode: !prev.zenMode }));
          return;
        }
      }

      // Single keys
      switch (key) {
        case 'v': case '1': setTool?.('select'); break;
        case 'r': case '2': setTool?.('rectangle'); break;
        case 'e': case '3': setTool?.('ellipse'); break;
        case 'd': case '4': setTool?.('diamond'); break;
        case 'l': case '5': setTool?.('line'); break;
        case 'a': case '6': setTool?.('arrow'); break;
        case 'p': case '7': setTool?.('freedraw'); break;
        case 't': case '8': setTool?.('text'); break;
        case 'x': setTool?.('eraser'); break;
        case 'h': setTool?.('hand'); break;
        case 'q':
          setAppState?.(prev => ({ ...prev, lockToolMode: !prev.lockToolMode }));
          break;
        case '?':
          showHelp?.();
          break;
        case 'delete':
        case 'backspace':
          e.preventDefault();
          deleteSelected?.();
          break;
        case 'escape':
          setTool?.('select');
          break;
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    tool, setTool, undo, redo, deleteSelected, selectAll,
    copySelected, pasteClipboard, duplicateSelected,
    groupSelected, ungroupSelected, toggleLock,
    bringToFront, sendToBack, saveToFile, loadFromFile,
    showExport, showHelp, appState, setAppState, activeTextId,
  ]);
}
