import { create } from 'zustand';
import { createHistory, record, redo as redoHistory, snapshot, undo as undoHistory } from '../utils/history.js';
import { newEdgeId, newNodeId } from '../utils/ids.js';
import { NODE_TYPE_INFO } from '../utils/nodeCatalog.js';
import { EDGE_MARKER, toFlowEdge, toFlowNode } from '../utils/serialize.js';

const PASTE_OFFSET = 40;

/** Label shown on edges leaving a Decision handle. */
const HANDLE_LABEL = { yes: 'Yes', no: 'No' };

const initialState = {
  drawingId: null,
  name: '',
  description: '',
  createdAt: null,
  updatedAt: null,
  viewport: { x: 0, y: 0, zoom: 1 },
  nodes: [],
  edges: [],
  history: createHistory(),
  clipboard: null,
  pasteCount: 0,
  /** Incremented on every change that must be saved. */
  revision: 0,
  /** Revision last confirmed by the server. */
  savedRevision: 0,
  /** Viewport changed since the last save (saved on leave, never triggers autosave alone). */
  viewportDirty: false,
  saveStatus: 'saved', // 'saving' | 'saved' | 'error'
  saveError: null,
  isDragging: false,
  dragOrigin: null,
  /** True while an image export is rendering (edges then reach into the hidden handles). */
  exporting: false,
};

function edgeKey(e) {
  return `${e.source}|${e.sourceHandle ?? ''}|${e.target}|${e.targetHandle ?? ''}`;
}

export const useEditorStore = create((set, get) => {
  /** Records the current graph in history before an edit. */
  const remember = (key = null) => {
    const { nodes, edges, history } = get();
    set({ history: record(history, snapshot(nodes, edges), { key }) });
  };
  const markDirty = (extra = {}) => set((s) => ({ ...extra, revision: s.revision + 1 }));

  return {
    ...initialState,

    // ---------------------------------------------------------------- lifecycle
    load(drawing) {
      set({
        ...initialState,
        drawingId: drawing.id,
        name: drawing.name,
        description: drawing.description ?? '',
        createdAt: drawing.createdAt,
        updatedAt: drawing.updatedAt,
        viewport: drawing.viewport ?? { x: 0, y: 0, zoom: 1 },
        nodes: (drawing.nodes ?? []).map(toFlowNode),
        edges: (drawing.edges ?? []).map(toFlowEdge),
        history: createHistory(),
      });
    },

    reset() {
      set({ ...initialState, history: createHistory() });
    },

    // ---------------------------------------------------------------- save bookkeeping
    markSaving() {
      set({ saveStatus: 'saving', saveError: null });
    },
    markSaved(revision, drawing) {
      set((s) => ({
        savedRevision: Math.max(s.savedRevision, revision),
        saveStatus: s.revision > revision ? 'saving' : 'saved',
        saveError: null,
        updatedAt: drawing?.updatedAt ?? s.updatedAt,
        viewportDirty: false,
      }));
    },
    markSaveError(error) {
      set({ saveStatus: 'error', saveError: error?.message ?? 'Could not save' });
    },

    // ---------------------------------------------------------------- React Flow wiring
    onNodesChange(changes) {
      const positionChanges = changes.getByType('position');
      const dragging = positionChanges.some((c) => c.dragging);
      // Keyboard arrow moves produce position changes without dragging: treat as an edit.
      const keyboardMove = positionChanges.length > 0 && !dragging && !get().isDragging;
      if (keyboardMove) remember('keyboard-move');
      set((s) => ({ nodes: changes.applyTo(s.nodes) }));
      if (keyboardMove) markDirty();
    },

    onEdgesChange(changes) {
      // Removals go through our own actions; only selection changes come from React Flow.
      set((s) => ({ edges: changes.applyTo(s.edges) }));
    },

    onNodeDragStart() {
      const { nodes, history } = get();
      remember();
      set({
        isDragging: true,
        dragOrigin: { history, positions: new Map(nodes.map((n) => [n.id, n.position])) },
      });
    },

    onNodeDragStop() {
      const { nodes, dragOrigin } = get();
      const moved = !dragOrigin || nodes.some((n) => {
        const before = dragOrigin.positions.get(n.id);
        return before && (before.x !== n.position.x || before.y !== n.position.y);
      });
      if (moved) {
        set({ isDragging: false, dragOrigin: null });
        markDirty();
      } else {
        // A click without movement: restore the history from before the drag started.
        set({ isDragging: false, dragOrigin: null, history: dragOrigin.history });
      }
    },

    setExporting(exporting) {
      set({ exporting });
    },

    setViewport(viewport) {
      set({ viewport, viewportDirty: true });
    },

    isValidConnection(connection) {
      if (connection.source === connection.target) return false;
      const key = edgeKey(connection);
      return !get().edges.some((e) => edgeKey(e) === key);
    },

    connect(connection) {
      if (!get().isValidConnection(connection)) return;
      remember();
      const edge = toFlowEdge({
        id: newEdgeId(),
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle ?? null,
        targetHandle: connection.targetHandle ?? null,
        label: HANDLE_LABEL[connection.sourceHandle] ?? '',
        style: 'smoothstep',
      });
      set((s) => ({ edges: [...s.edges, edge] }));
      markDirty();
    },

    // ---------------------------------------------------------------- node editing
    addNode(type, position) {
      const info = NODE_TYPE_INFO[type];
      if (!info) return null;
      remember();
      const node = {
        ...toFlowNode({
          id: newNodeId(),
          type,
          position,
          data: { label: info.defaultLabel, description: '', accent: info.accent },
        }),
        selected: true,
      };
      set((s) => ({
        nodes: [...s.nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), node],
        edges: s.edges.map((e) => (e.selected ? { ...e, selected: false } : e)),
      }));
      markDirty();
      return node;
    },

    updateNodeData(id, patch, field = 'data') {
      remember(`node:${id}:${field}`);
      set((s) => ({
        nodes: s.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)),
      }));
      markDirty();
    },

    updateEdge(id, patch, field = 'edge') {
      remember(`edge:${id}:${field}`);
      set((s) => ({
        edges: s.edges.map((e) => {
          if (e.id !== id) return e;
          const next = { ...e };
          if ('label' in patch) next.label = patch.label;
          if ('style' in patch) next.data = { ...e.data, style: patch.style };
          return next;
        }),
      }));
      markDirty();
    },

    setName(name) {
      set({ name });
      markDirty();
    },

    // ---------------------------------------------------------------- selection
    selectOnly({ nodeIds = [], edgeIds = [] }) {
      const ns = new Set(nodeIds);
      const es = new Set(edgeIds);
      set((s) => ({
        nodes: s.nodes.map((n) => (!!n.selected === ns.has(n.id) ? n : { ...n, selected: ns.has(n.id) })),
        edges: s.edges.map((e) => (!!e.selected === es.has(e.id) ? e : { ...e, selected: es.has(e.id) })),
      }));
    },

    selectAll() {
      set((s) => ({
        nodes: s.nodes.map((n) => ({ ...n, selected: true })),
        edges: s.edges.map((e) => ({ ...e, selected: true })),
      }));
    },

    clearSelection() {
      get().selectOnly({});
    },

    // ---------------------------------------------------------------- deletion
    deleteElements({ nodeIds = [], edgeIds = [] }) {
      const ns = new Set(nodeIds);
      const es = new Set(edgeIds);
      const { nodes, edges } = get();
      const removesSomething =
        nodes.some((n) => ns.has(n.id)) || edges.some((e) => es.has(e.id) || ns.has(e.source) || ns.has(e.target));
      if (!removesSomething) return;
      remember();
      set({
        nodes: nodes.filter((n) => !ns.has(n.id)),
        // Removing a node removes its connected edges.
        edges: edges.filter((e) => !es.has(e.id) && !ns.has(e.source) && !ns.has(e.target)),
      });
      markDirty();
    },

    deleteSelection() {
      const { nodes, edges } = get();
      get().deleteElements({
        nodeIds: nodes.filter((n) => n.selected).map((n) => n.id),
        edgeIds: edges.filter((e) => e.selected).map((e) => e.id),
      });
    },

    /** Removes every edge connected to the given nodes. */
    disconnect(nodeIds) {
      const ns = new Set(nodeIds);
      const edgeIds = get()
        .edges.filter((e) => ns.has(e.source) || ns.has(e.target))
        .map((e) => e.id);
      if (edgeIds.length) get().deleteElements({ edgeIds });
    },

    // ---------------------------------------------------------------- clipboard
    copySelection() {
      const { nodes, edges } = get();
      const selected = nodes.filter((n) => n.selected);
      if (selected.length === 0) return false;
      const ids = new Set(selected.map((n) => n.id));
      const s = snapshot(
        selected,
        edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
      );
      set({ clipboard: s, pasteCount: 0 });
      return true;
    },

    paste() {
      const { clipboard, pasteCount } = get();
      if (!clipboard || clipboard.nodes.length === 0) return;
      get().insertCopies(clipboard, PASTE_OFFSET * (pasteCount + 1));
      set({ pasteCount: pasteCount + 1 });
    },

    duplicateSelection(nodeIds) {
      const { nodes, edges } = get();
      const ids = new Set(nodeIds ?? nodes.filter((n) => n.selected).map((n) => n.id));
      if (ids.size === 0) return;
      const s = snapshot(
        nodes.filter((n) => ids.has(n.id)),
        edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
      );
      get().insertCopies(s, PASTE_OFFSET);
    },

    /** Inserts copies of nodes (and the edges between them) with new ids, selected. */
    insertCopies(source, offset) {
      remember();
      const idMap = new Map(source.nodes.map((n) => [n.id, newNodeId()]));
      const newNodes = source.nodes.map((n) => ({
        ...n,
        id: idMap.get(n.id),
        position: { x: n.position.x + offset, y: n.position.y + offset },
        data: { ...n.data },
        selected: true,
      }));
      const newEdges = source.edges.map((e) => ({
        ...e,
        id: newEdgeId(),
        source: idMap.get(e.source),
        target: idMap.get(e.target),
        data: { ...e.data },
        markerEnd: EDGE_MARKER,
        selected: false,
      }));
      set((s) => ({
        nodes: [...s.nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), ...newNodes],
        edges: [...s.edges.map((e) => (e.selected ? { ...e, selected: false } : e)), ...newEdges],
      }));
      markDirty();
    },

    // ---------------------------------------------------------------- history
    undo() {
      const { history, nodes, edges } = get();
      const result = undoHistory(history, snapshot(nodes, edges));
      if (!result) return;
      set({ history: result.history, nodes: result.state.nodes, edges: result.state.edges });
      markDirty();
    },

    redo() {
      const { history, nodes, edges } = get();
      const result = redoHistory(history, snapshot(nodes, edges));
      if (!result) return;
      set({ history: result.history, nodes: result.state.nodes, edges: result.state.edges });
      markDirty();
    },
  };
});

