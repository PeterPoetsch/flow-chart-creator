import { beforeEach, describe, expect, it } from 'vitest';
import { NodeChangeset } from '@xyflow/react';
import { useEditorStore } from './editorStore.js';

const store = () => useEditorStore.getState();

function loadSample() {
  store().load({
    id: 'd1',
    name: 'Sample',
    description: '',
    viewport: { x: 0, y: 0, zoom: 1 },
    nodes: [
      { id: 's', type: 'start', position: { x: 0, y: 0 }, data: { label: 'Start' } },
      { id: 'd', type: 'decision', position: { x: 200, y: 0 }, data: { label: 'Ok?' } },
      { id: 'e', type: 'end', position: { x: 400, y: 0 }, data: { label: 'End' } },
    ],
    edges: [{ id: 'e1', source: 's', target: 'd', sourceHandle: 'output', targetHandle: 'input' }],
  });
}

describe('editorStore', () => {
  beforeEach(loadSample);

  it('adds a node, selects it and marks the drawing dirty', () => {
    const node = store().addNode('step', { x: 10, y: 20 });
    expect(store().nodes).toHaveLength(4);
    expect(store().nodes.filter((n) => n.selected).map((n) => n.id)).toEqual([node.id]);
    expect(node.data).toMatchObject({ label: 'New step', accent: 'blue' });
    expect(store().revision).toBeGreaterThan(store().savedRevision);
  });

  it('labels Decision branches automatically and rejects duplicate or self connections', () => {
    store().connect({ source: 'd', sourceHandle: 'yes', target: 'e', targetHandle: 'input' });
    expect(store().edges.at(-1)).toMatchObject({ label: 'Yes', type: 'flow', data: { style: 'smoothstep' } });
    store().connect({ source: 'd', sourceHandle: 'yes', target: 'e', targetHandle: 'input' });
    store().connect({ source: 'd', sourceHandle: 'no', target: 'd', targetHandle: 'input' });
    expect(store().edges).toHaveLength(2);
  });

  it('removes connected edges when a node is deleted, and undo restores both', () => {
    store().selectOnly({ nodeIds: ['d'] });
    store().deleteSelection();
    expect(store().nodes.map((n) => n.id)).toEqual(['s', 'e']);
    expect(store().edges).toEqual([]);
    store().undo();
    expect(store().nodes.map((n) => n.id)).toEqual(['s', 'd', 'e']);
    expect(store().edges.map((e) => e.id)).toEqual(['e1']);
    store().redo();
    expect(store().nodes).toHaveLength(2);
  });

  it('undoes label typing as one step', () => {
    store().updateNodeData('s', { label: 'S' }, 'label');
    store().updateNodeData('s', { label: 'St' }, 'label');
    store().updateNodeData('s', { label: 'Sta' }, 'label');
    store().undo();
    expect(store().nodes[0].data.label).toBe('Start');
  });

  it('copies and pastes nodes with the edges between them, offset and with new ids', () => {
    store().selectOnly({ nodeIds: ['s', 'd'] });
    expect(store().copySelection()).toBe(true);
    store().paste();
    const { nodes, edges } = store();
    expect(nodes).toHaveLength(5);
    const pasted = nodes.filter((n) => n.selected);
    expect(pasted).toHaveLength(2);
    expect(pasted.every((n) => !['s', 'd'].includes(n.id))).toBe(true);
    expect(pasted[0].position).toEqual({ x: 40, y: 40 });
    const pastedIds = new Set(pasted.map((n) => n.id));
    expect(edges.filter((e) => pastedIds.has(e.source) && pastedIds.has(e.target))).toHaveLength(1);
    store().paste();
    expect(store().nodes.filter((n) => n.selected)[0].position).toEqual({ x: 80, y: 80 });
  });

  it('duplicates the selection', () => {
    store().selectOnly({ nodeIds: ['e'] });
    store().duplicateSelection();
    expect(store().nodes).toHaveLength(4);
    expect(store().nodes.at(-1)).toMatchObject({ type: 'end', position: { x: 440, y: 40 }, selected: true });
  });

  it('disconnects a node from all its edges', () => {
    store().disconnect(['d']);
    expect(store().edges).toEqual([]);
    expect(store().nodes).toHaveLength(3);
  });

  it('records one undo step per drag and none for a click without movement', () => {
    store().onNodeDragStart();
    store().onNodesChange(new NodeChangeset([{ id: 's', type: 'position', position: { x: 50, y: 50 }, dragging: true }]));
    expect(store().isDragging).toBe(true);
    store().onNodeDragStop();
    expect(store().history.past).toHaveLength(1);
    store().onNodeDragStart();
    store().onNodeDragStop();
    expect(store().history.past).toHaveLength(1);
    store().undo();
    expect(store().nodes[0].position).toEqual({ x: 0, y: 0 });
  });

  it('tracks save state by revision', () => {
    store().setName('Renamed');
    const revision = store().revision;
    store().markSaving();
    store().setName('Renamed again');
    store().markSaved(revision, { updatedAt: 'x' });
    expect(store().saveStatus).toBe('saving'); // newer edits still pending
    store().markSaved(store().revision, { updatedAt: 'y' });
    expect(store().saveStatus).toBe('saved');
    store().markSaveError(new Error('offline'));
    expect(store()).toMatchObject({ saveStatus: 'error', saveError: 'offline' });
  });
});
