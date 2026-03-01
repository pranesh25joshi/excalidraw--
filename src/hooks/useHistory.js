import { useState, useRef, useCallback } from 'react';

export default function useHistory(initialState) {
  const [state, setState] = useState(initialState);
  const historyRef = useRef({
    past: [JSON.parse(JSON.stringify(initialState))],
    future: [],
    lastCheckpoint: JSON.stringify(initialState),
  });

  const checkpoint = useCallback(() => {
    const current = JSON.stringify(state);
    const h = historyRef.current;
    if (current !== h.lastCheckpoint) {
      h.past.push(JSON.parse(current));
      h.future = [];
      h.lastCheckpoint = current;
      // Keep history manageable
      if (h.past.length > 100) h.past.shift();
    }
  }, [state]);

  const undo = useCallback(() => {
    const h = historyRef.current;
    if (h.past.length <= 1) return;
    const current = h.past.pop();
    h.future.push(current);
    const prev = h.past[h.past.length - 1];
    h.lastCheckpoint = JSON.stringify(prev);
    setState(JSON.parse(JSON.stringify(prev)));
  }, []);

  const redo = useCallback(() => {
    const h = historyRef.current;
    if (h.future.length === 0) return;
    const next = h.future.pop();
    h.past.push(next);
    h.lastCheckpoint = JSON.stringify(next);
    setState(JSON.parse(JSON.stringify(next)));
  }, []);

  return [state, setState, undo, redo, checkpoint];
}
