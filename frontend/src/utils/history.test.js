import { describe, expect, it } from 'vitest';
import { COALESCE_MS, HISTORY_LIMIT, createHistory, record, redo, snapshot, undo } from './history.js';

const state = (label) => ({ nodes: [{ id: 'n', data: { label } }], edges: [] });

describe('history', () => {
  it('undoes and redoes in order', () => {
    let h = createHistory();
    h = record(h, state('a'));
    h = record(h, state('b'));
    const u1 = undo(h, state('c'));
    expect(u1.state).toEqual(state('b'));
    const u2 = undo(u1.history, u1.state);
    expect(u2.state).toEqual(state('a'));
    expect(undo(u2.history, u2.state)).toBeNull();
    const r1 = redo(u2.history, u2.state);
    expect(r1.state).toEqual(state('b'));
    const r2 = redo(r1.history, r1.state);
    expect(r2.state).toEqual(state('c'));
    expect(redo(r2.history, r2.state)).toBeNull();
  });

  it('clears the redo stack on a new edit', () => {
    let h = record(createHistory(), state('a'));
    const u = undo(h, state('b'));
    h = record(u.history, u.state);
    expect(h.future).toEqual([]);
  });

  it('coalesces edits with the same key inside the time window', () => {
    let h = createHistory();
    h = record(h, state('a'), { key: 'label', now: 1000 });
    h = record(h, state('ab'), { key: 'label', now: 1000 + COALESCE_MS / 2 });
    expect(h.past).toHaveLength(1);
    h = record(h, state('abc'), { key: 'label', now: 1000 + COALESCE_MS * 3 });
    expect(h.past).toHaveLength(2);
    h = record(h, state('x'), { key: 'other', now: 1000 + COALESCE_MS * 3 + 1 });
    expect(h.past).toHaveLength(3);
  });

  it('caps the number of steps', () => {
    let h = createHistory();
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) h = record(h, state(String(i)));
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    expect(h.past[0]).toEqual(state('10'));
  });

  it('strips selection and drag state from snapshots', () => {
    const s = snapshot([{ id: 'n', selected: true, dragging: true, measured: { width: 1, height: 2 } }], [{ id: 'e', selected: true }]);
    expect(s).toEqual({ nodes: [{ id: 'n', measured: { width: 1, height: 2 } }], edges: [{ id: 'e' }] });
  });
});
