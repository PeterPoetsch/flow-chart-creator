/**
 * Snapshot-based undo/redo history. Pure functions over a `{ past, future }` object so
 * they are easy to test; the editor store wraps them.
 *
 * Snapshots contain nodes and edges without selection/drag state. Measured sizes are kept
 * so restored nodes stay visible without React Flow re-measuring them.
 */
export const HISTORY_LIMIT = 100;
/** Edits with the same coalesce key within this window become one undo step (e.g. typing). */
export const COALESCE_MS = 1000;

export function createHistory() {
  return { past: [], future: [], lastKey: null, lastTime: 0 };
}

export function snapshot(nodes, edges) {
  return {
    nodes: nodes.map(({ selected, dragging, ...rest }) => rest),
    edges: edges.map(({ selected, ...rest }) => rest),
  };
}

/**
 * Records the state *before* an edit. Returns the new history.
 * When `key` matches the previous record and it happened recently, the edit is merged.
 */
export function record(history, current, { key = null, now = Date.now() } = {}) {
  if (key && history.lastKey === key && now - history.lastTime < COALESCE_MS) {
    return { ...history, lastTime: now };
  }
  const past = [...history.past, current];
  if (past.length > HISTORY_LIMIT) past.shift();
  return { past, future: [], lastKey: key, lastTime: now };
}

export function undo(history, current) {
  if (history.past.length === 0) return null;
  const previous = history.past[history.past.length - 1];
  return {
    history: {
      past: history.past.slice(0, -1),
      future: [current, ...history.future],
      lastKey: null,
      lastTime: 0,
    },
    state: previous,
  };
}

export function redo(history, current) {
  if (history.future.length === 0) return null;
  const [next, ...future] = history.future;
  return {
    history: { past: [...history.past, current], future, lastKey: null, lastTime: 0 },
    state: next,
  };
}
