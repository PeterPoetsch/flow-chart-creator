import { Background, BackgroundVariant, ConnectionLineType, MiniMap, ReactFlow, useReactFlow } from '@xyflow/react';
import { useCallback, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useIsTouch } from '../../hooks/useMediaQuery.js';
import { useEditorStore } from '../../store/editorStore.js';
import { COMPACT_FIT_VIEW, DATA_TRANSFER_TYPE, NODE_SIZE, NODE_TYPE_INFO } from '../../utils/nodeCatalog.js';
import { edgeTypes } from '../Edges/FlowEdge.jsx';
import { nodeTypes } from '../Nodes/index.js';
import CanvasControls from './CanvasControls.jsx';
import ContextMenu from './ContextMenu.jsx';

const SNAP_GRID = [10, 10];
const FIT_VIEW_OPTIONS = { padding: '8%', maxZoom: 1.25 };

const selector = (s) => ({
  nodes: s.nodes,
  edges: s.edges,
  onNodesChange: s.onNodesChange,
  onEdgesChange: s.onEdgesChange,
  onNodeDragStart: s.onNodeDragStart,
  onNodeDragStop: s.onNodeDragStop,
  connect: s.connect,
  isValidConnection: s.isValidConnection,
  setViewport: s.setViewport,
  addNode: s.addNode,
});

function minimapColor(node) {
  const accent = node.data?.accent ?? NODE_TYPE_INFO[node.type]?.accent ?? 'blue';
  return `var(--accent-${accent})`;
}

export default function FlowCanvas({ theme, canvasRef, initialViewport, fitOnLoad, compact, editing, onNodeTap, onPaneTap }) {
  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onNodeDragStart,
    onNodeDragStop,
    connect,
    isValidConnection,
    setViewport,
    addNode,
  } = useEditorStore(useShallow(selector));
  const { screenToFlowPosition } = useReactFlow();
  const touch = useIsTouch();
  const [menu, setMenu] = useState(null);

  const onDragOver = useCallback((event) => {
    if (event.dataTransfer.types.includes(DATA_TRANSFER_TYPE)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    }
  }, []);

  const onDrop = useCallback(
    (event) => {
      const type = event.dataTransfer.getData(DATA_TRANSFER_TYPE);
      if (!type || !NODE_TYPE_INFO[type]) return;
      event.preventDefault();
      const size = NODE_SIZE[type];
      const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      addNode(type, { x: point.x - size.width / 2, y: point.y - size.height / 2 });
    },
    [screenToFlowPosition, addNode],
  );

  const openMenu = useCallback((event, nodeIds, edgeIds) => {
    event.preventDefault();
    useEditorStore.getState().selectOnly({ nodeIds, edgeIds });
    setMenu({ x: event.clientX, y: event.clientY, nodeIds, edgeIds });
  }, []);

  const onNodeContextMenu = useCallback(
    (event, node) => {
      const selected = useEditorStore.getState().nodes.filter((n) => n.selected).map((n) => n.id);
      // Right-clicking inside a multi-selection acts on the whole selection.
      const nodeIds = selected.includes(node.id) ? selected : [node.id];
      const edgeIds = selected.includes(node.id)
        ? useEditorStore.getState().edges.filter((e) => e.selected).map((e) => e.id)
        : [];
      openMenu(event, nodeIds, edgeIds);
    },
    [openMenu],
  );

  const onEdgeContextMenu = useCallback((event, edge) => openMenu(event, [], [edge.id]), [openMenu]);

  const onSelectionContextMenu = useCallback(
    (event, selectedNodes) => {
      const edgeIds = useEditorStore.getState().edges.filter((e) => e.selected).map((e) => e.id);
      openMenu(
        event,
        selectedNodes.map((n) => n.id),
        edgeIds,
      );
    },
    [openMenu],
  );

  const closeMenu = useCallback(() => setMenu(null), []);

  return (
    <div className="flow-canvas relative h-full w-full" ref={canvasRef} onDragOver={onDragOver} onDrop={onDrop}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStart={onNodeDragStart}
        onNodeDragStop={onNodeDragStop}
        onSelectionDragStart={onNodeDragStart}
        onSelectionDragStop={onNodeDragStop}
        onConnect={connect}
        isValidConnection={isValidConnection}
        // The view saved with the drawing is the desktop one. A phone always fits on open instead.
        onMoveEnd={compact ? undefined : (_, viewport) => setViewport(viewport)}
        onNodeClick={onNodeTap}
        onNodeContextMenu={onNodeContextMenu}
        onEdgeContextMenu={onEdgeContextMenu}
        onSelectionContextMenu={onSelectionContextMenu}
        onPaneContextMenu={(e) => {
          e.preventDefault();
          closeMenu();
        }}
        onPaneClick={() => {
          closeMenu();
          onPaneTap?.();
        }}
        defaultViewport={initialViewport}
        fitView={fitOnLoad}
        fitViewOptions={compact ? COMPACT_FIT_VIEW : FIT_VIEW_OPTIONS}
        // A finger is never perfectly still: without this a tap moves the node or the canvas.
        nodeDragThreshold={touch ? 8 : 1}
        paneDragThreshold={touch ? 8 : 1}
        connectionDragThreshold={touch ? 6 : 1}
        connectionRadius={touch ? 44 : 20}
        minZoom={0.1}
        maxZoom={3}
        snapToGrid
        snapGrid={SNAP_GRID}
        deleteKeyCode={null}
        connectionLineType={ConnectionLineType.SmoothStep}
        forceColorMode={theme}
        elevateEdgesOnSelect
        proOptions={{ hideAttribution: false }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.6} color="var(--canvas-dot)" bgColor="var(--canvas)" />
        {compact ? null : (
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            nodeColor={minimapColor}
            nodeStrokeWidth={0}
            nodeBorderRadius={6}
            ariaLabel="Minimap"
            className="!m-3"
          />
        )}
        {editing ? null : <CanvasControls compact={compact} />}
        {nodes.length === 0 ? (
          <div className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center">
            <div className="rounded-xl border border-dashed border-line-strong bg-surface/80 px-6 py-5 text-center backdrop-blur-sm">
              <p className="text-sm font-medium text-ink">Your canvas is empty</p>
              <p className="mt-1 text-xs text-muted">
                {compact ? 'Tap a node below to add it here.' : 'Drag a node from the left, or click one to add it here.'}
              </p>
            </div>
          </div>
        ) : null}
      </ReactFlow>
      {menu ? (
        <ContextMenu
          menu={menu}
          onClose={closeMenu}
          onDuplicate={() => useEditorStore.getState().duplicateSelection(menu.nodeIds)}
          onDisconnect={() => useEditorStore.getState().disconnect(menu.nodeIds)}
          onDelete={() => useEditorStore.getState().deleteElements({ nodeIds: menu.nodeIds, edgeIds: menu.edgeIds })}
        />
      ) : null}
    </div>
  );
}
