import { describe, expect, it } from 'vitest';
import { fromFlowEdge, fromFlowNode, toDrawingPayload, toFlowEdge, toFlowNode } from './serialize.js';

describe('serialize', () => {
  it('round-trips nodes and strips React Flow runtime fields', () => {
    const stored = { id: 'n1', type: 'decision', position: { x: 1.234, y: 2 }, data: { label: 'Ok?', accent: 'amber' } };
    const flow = { ...toFlowNode(stored), selected: true, measured: { width: 10, height: 10 }, dragging: false };
    expect(fromFlowNode(flow)).toEqual({ id: 'n1', type: 'decision', position: { x: 1.23, y: 2 }, data: { label: 'Ok?', accent: 'amber' } });
  });

  it('defaults node accent from the node type', () => {
    expect(toFlowNode({ id: 'a', type: 'start', position: { x: 0, y: 0 }, data: { label: 'S' } }).data.accent).toBe('green');
  });

  it('round-trips edges with label and style', () => {
    const stored = { id: 'e', source: 'a', target: 'b', sourceHandle: 'yes', targetHandle: 'input', label: 'Yes', style: 'straight' };
    expect(fromFlowEdge({ ...toFlowEdge(stored), selected: true })).toEqual(stored);
    expect(fromFlowEdge(toFlowEdge({ id: 'e', source: 'a', target: 'b' }))).toEqual({
      id: 'e',
      source: 'a',
      target: 'b',
      sourceHandle: null,
      targetHandle: null,
      style: 'smoothstep',
    });
  });

  it('builds a PUT payload with a fallback name and clamped zoom', () => {
    const payload = toDrawingPayload({ name: '  ', description: '', viewport: { x: 1, y: 2, zoom: 50 }, nodes: [], edges: [] });
    expect(payload).toEqual({ name: 'Untitled drawing', description: '', viewport: { x: 1, y: 2, zoom: 10 }, nodes: [], edges: [] });
  });
});
