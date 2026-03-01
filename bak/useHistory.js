import { useState, useCallback } from 'react';

export function useHistory(initialElements) {
  const [history, setHistory] = useState([initialElements]);
  const [index, setIndex] = useState(0);

  const push = useCallback((elements) => {
    setHistory(prev => {
      const newHistory = prev.slice(0, index + 1);
      newHistory.push(elements);
      return newHistory;
    });
    setIndex(prev => prev + 1);
  }, [index]);

  const undo = useCallback(() => {
    if (index <= 0) return null;
    setIndex(prev => prev - 1);
    return history[index - 1];
  }, [history, index]);

  const redo = useCallback(() => {
    if (index >= history.length - 1) return null;
    setIndex(prev => prev + 1);
    return history[index + 1];
  }, [history, index]);

  const canUndo = index > 0;
  const canRedo = index < history.length - 1;

  return { push, undo, redo, canUndo, canRedo };
}
