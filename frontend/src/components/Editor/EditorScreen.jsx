import { ReactFlowProvider, useReactFlow } from '@xyflow/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { drawingsApi } from '../../api/drawings.js';
import { useAutosave } from '../../hooks/useAutosave.js';
import { navigate } from '../../hooks/useHashRoute.js';
import { COMPACT_QUERY, useIsCompact } from '../../hooks/useMediaQuery.js';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts.js';
import { trackPendingSave } from '../../hooks/pendingSave.js';
import { useEditorStore } from '../../store/editorStore.js';
import { exportDiagram } from '../../utils/exportDiagram.js';
import { resolveConnection } from '../../utils/connectTargets.js';
import { clearBackup, readBackup } from '../../utils/localBackup.js';
import { NODE_SIZE } from '../../utils/nodeCatalog.js';
import FlowCanvas from '../Canvas/FlowCanvas.jsx';
import NodePalette from '../Canvas/NodePalette.jsx';
import Icon from '../common/Icon.jsx';
import Inspector from '../Inspector/Inspector.jsx';
import InspectorSheet from '../Mobile/InspectorSheet.jsx';
import MobilePalette from '../Mobile/MobilePalette.jsx';
import SelectionBar from '../Mobile/SelectionBar.jsx';
import StatusBar from '../Layout/StatusBar.jsx';
import TopBar from '../Layout/TopBar.jsx';

/** Loads a drawing and shows the editor once it is in the store. */
export default function EditorScreen({ drawingId, theme, onToggleTheme }) {
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    drawingsApi.get(drawingId).then(
      (drawing) => {
        if (cancelled) return;
        useEditorStore.getState().load(drawing);
        setState({
          status: 'ready',
          fitOnLoad: shouldFitOnLoad(drawing),
          viewport: drawing.viewport,
          backup: readBackup(drawing.id, drawing.updatedAt),
          drawing,
        });
      },
      (error) => !cancelled && setState({ status: 'error', error }),
    );
    return () => {
      cancelled = true;
    };
  }, [drawingId]);

  if (state.status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted" aria-busy="true">
        Loading drawing…
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <p className="text-sm text-ink">{state.error.status === 404 ? 'This drawing does not exist anymore.' : state.error.message}</p>
        <button type="button" className="btn" onClick={() => navigate('/')}>
          <Icon name="back" /> Back to library
        </button>
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <EditorWorkspace
        key={drawingId}
        theme={theme}
        onToggleTheme={onToggleTheme}
        initialViewport={state.viewport}
        fitOnLoad={state.fitOnLoad}
        backup={state.backup}
        drawing={state.drawing}
      />
    </ReactFlowProvider>
  );
}

/** A saved viewport at the default position with content elsewhere is better served by fitting. */
function shouldFitOnLoad(drawing) {
  const v = drawing.viewport;
  // A view saved on a large screen rarely shows anything useful on a phone.
  const compact = window.matchMedia(COMPACT_QUERY).matches;
  return drawing.nodes.length > 0 && (compact || !v || (v.x === 0 && v.y === 0 && v.zoom === 1));
}

/** Room taken by the floating selection actions at the bottom of a small canvas. */
const SELECTION_BAR_SPACE = 72;
/** Distance between the top of the canvas and a node that is being edited in the sheet. */
const EDIT_TOP_MARGIN = 16;

/** Id of the selected node or edge if exactly one element is selected. */
function soleSelectedId(s) {
  const nodes = s.nodes.filter((n) => n.selected);
  const edges = s.edges.filter((e) => e.selected);
  return nodes.length + edges.length === 1 ? (nodes[0] ?? edges[0]).id : null;
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function EditorWorkspace({ theme, onToggleTheme, initialViewport, fitOnLoad, backup, drawing }) {
  const { flush, retry } = useAutosave();
  const { screenToFlowPosition, getNodesBounds, setCenter, getInternalNode, getZoom, setViewport } = useReactFlow();
  const canvasRef = useRef(null);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState(null);
  const [pendingBackup, setPendingBackup] = useState(backup);
  const name = useEditorStore((s) => s.name);
  const compact = useIsCompact();
  /** Touch connect mode: { nodeId, handle, hint } while waiting for a tap on the target node. */
  const [connectFrom, setConnectFrom] = useState(null);
  /** Id of the element open in the bottom sheet. It closes by itself when the selection changes. */
  const [editingId, setEditingId] = useState(null);
  const selectedId = useEditorStore(soleSelectedId);
  const connectSourceExists = useEditorStore((s) => !!connectFrom && s.nodes.some((n) => n.id === connectFrom.nodeId));
  const editing = compact && editingId !== null && editingId === selectedId;
  const connecting = compact && connectSourceExists;

  useKeyboardShortcuts({ enabled: !exporting });

  useEffect(() => {
    document.title = `${name || 'Untitled drawing'} – FlowSketch`;
  }, [name]);

  // Save immediately when leaving the editor (back button, browser navigation).
  useEffect(() => () => void trackPendingSave(flush().catch(() => undefined)), [flush]);

  const goBack = useCallback(() => navigate('/'), []);

  /** Adds a node in the middle of the visible canvas, cascading if the spot is taken. */
  const addNodeAtCenter = useCallback(
    (type) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const center = screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      const size = NODE_SIZE[type];
      let position = { x: center.x - size.width / 2, y: center.y - size.height / 2 };
      const gap = 16;
      const overlaps = (p) =>
        useEditorStore.getState().nodes.some((n) => {
          const w = n.measured?.width ?? NODE_SIZE[n.type]?.width ?? 200;
          const h = n.measured?.height ?? NODE_SIZE[n.type]?.height ?? 72;
          return (
            p.x < n.position.x + w + gap &&
            p.x + size.width + gap > n.position.x &&
            p.y < n.position.y + h + gap &&
            p.y + size.height + gap > n.position.y
          );
        });
      // Move down until the spot is free (then start a new column to the right).
      for (let i = 0; i < 40 && overlaps(position); i++) {
        position = i % 8 === 7
          ? { x: position.x + 240, y: center.y - size.height / 2 }
          : { x: position.x, y: position.y + 40 };
      }
      useEditorStore.getState().addNode(type, position);
      setConnectFrom(null);
      if (!compact) return;
      // A small canvas fills up quickly: follow the new node when it landed outside the view.
      const topLeft = screenToFlowPosition({ x: rect.left, y: rect.top });
      const bottomRight = screenToFlowPosition({ x: rect.right, y: rect.bottom - SELECTION_BAR_SPACE });
      const visible =
        position.x >= topLeft.x &&
        position.y >= topLeft.y &&
        position.x + size.width <= bottomRight.x &&
        position.y + size.height <= bottomRight.y;
      if (!visible) {
        setCenter(position.x + size.width / 2, position.y + size.height / 2, { zoom: getZoom(), duration: 200 });
      }
    },
    [screenToFlowPosition, compact, setCenter, getZoom],
  );

  const onNodeTap = useCallback(
    (_, node) => {
      if (!connecting) return;
      const store = useEditorStore.getState();
      const { connection, reason } = resolveConnection(connectFrom, node, store.isValidConnection);
      if (connection) {
        store.connect(connection);
        setConnectFrom(null);
      } else {
        setConnectFrom({ ...connectFrom, hint: reason });
      }
    },
    [connecting, connectFrom],
  );

  /** Opens the sheet and moves the node to the part of the canvas that stays visible above it. */
  const editSelection = useCallback(() => {
    setEditingId(selectedId);
    const node = getInternalNode(selectedId);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!node || !rect) return;
    const zoom = Math.min(Math.max(getZoom(), 0.7), 1);
    const { x, y } = node.internals.positionAbsolute;
    setViewport(
      { x: rect.width / 2 - (x + (node.measured?.width ?? 0) / 2) * zoom, y: EDIT_TOP_MARGIN - y * zoom, zoom },
      { duration: 200 },
    );
  }, [selectedId, getInternalNode, getZoom, setViewport]);

  const focusElement = useCallback(
    (warning) => {
      const store = useEditorStore.getState();
      if (warning.nodeId) {
        store.selectOnly({ nodeIds: [warning.nodeId] });
        const node = getInternalNode(warning.nodeId);
        if (node) {
          const w = node.measured?.width ?? 0;
          const h = node.measured?.height ?? 0;
          setCenter(node.internals.positionAbsolute.x + w / 2, node.internals.positionAbsolute.y + h / 2, {
            zoom: 1.1,
            duration: 300,
          });
        }
      } else if (warning.edgeId) {
        store.selectOnly({ edgeIds: [warning.edgeId] });
      }
    },
    [getInternalNode, setCenter],
  );

  const runExport = useCallback(
    async (format) => {
      const store = useEditorStore.getState();
      if (store.nodes.length === 0) return;
      setNotice(null);
      setExporting(true);
      store.setExporting(true);
      try {
        await flush().catch(() => undefined); // export works even if the save fails
        store.clearSelection();
        // Let React render the deselected, light-themed diagram before capturing it.
        await nextFrame();
        await nextFrame();
        const viewportElement = canvasRef.current?.querySelector('.react-flow__viewport');
        if (!viewportElement) throw new Error('Canvas not ready');
        const bounds = getNodesBounds(useEditorStore.getState().nodes);
        await exportDiagram({ format, viewportElement, bounds, name: useEditorStore.getState().name });
      } catch (error) {
        console.error(error);
        setNotice(`Export failed: ${error.message ?? error}`);
      } finally {
        useEditorStore.getState().setExporting(false);
        setExporting(false);
      }
    },
    [flush, getNodesBounds],
  );

  const restoreBackup = useCallback(() => {
    const store = useEditorStore.getState();
    store.load({ ...drawing, ...pendingBackup.payload });
    store.setName(pendingBackup.payload.name); // marks the restored state dirty so it is saved
    setPendingBackup(null);
  }, [drawing, pendingBackup]);

  const discardBackup = useCallback(() => {
    clearBackup(drawing.id);
    setPendingBackup(null);
  }, [drawing]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-app">
      <TopBar
        onBack={goBack}
        onRetrySave={retry}
        onExport={runExport}
        onFocusElement={focusElement}
        theme={theme}
        onToggleTheme={onToggleTheme}
        compact={compact}
      />
      <div className="flex min-h-0 flex-1">
        {compact ? null : <NodePalette onAdd={addNodeAtCenter} />}
        <main className={`relative min-w-0 flex-1 ${exporting ? 'theme-light is-exporting' : ''}`}>
          <FlowCanvas
            theme={exporting ? 'light' : theme}
            canvasRef={canvasRef}
            initialViewport={initialViewport}
            fitOnLoad={fitOnLoad}
            compact={compact}
            editing={editing}
            onNodeTap={onNodeTap}
            onPaneTap={() => setConnectFrom(null)}
          />
          {compact && !editing ? (
            <SelectionBar
              connecting={connecting}
              connectHint={connectFrom?.hint}
              onConnect={setConnectFrom}
              onCancelConnect={() => setConnectFrom(null)}
              onEdit={editSelection}
            />
          ) : null}
          {exporting ? (
            <div className="export-overlay" data-theme={theme}>
              <span className="flex items-center gap-2 text-sm text-muted">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" /> Exporting…
              </span>
            </div>
          ) : null}
          {pendingBackup ? (
            <div
              role="alert"
              className="absolute top-3 left-1/2 z-10 flex w-max max-w-[92%] -translate-x-1/2 items-center compact:flex-wrap gap-3 rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-ink shadow-pop"
            >
              <Icon name="warning" className="text-warning" />
              <span className="min-w-0">
                Unsaved changes from {new Date(pendingBackup.savedAt).toLocaleString()} were kept in this browser.
              </span>
              <button type="button" className="btn btn-primary h-7" onClick={restoreBackup}>
                Restore
              </button>
              <button type="button" className="btn h-7" onClick={discardBackup}>
                Discard
              </button>
            </div>
          ) : null}
          {notice ? (
            <div className="absolute top-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger shadow-panel">
              <Icon name="alert" /> {notice}
              <button type="button" className="ml-2 text-xs underline" onClick={() => setNotice(null)}>
                Dismiss
              </button>
            </div>
          ) : null}
        </main>
        {compact ? null : <Inspector />}
      </div>
      {compact ? <MobilePalette onAdd={addNodeAtCenter} /> : <StatusBar onRetrySave={retry} />}
      {editing ? <InspectorSheet onClose={() => setEditingId(null)} /> : null}
    </div>
  );
}
