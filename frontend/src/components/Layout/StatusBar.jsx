import { useViewport } from '@xyflow/react';
import { useEditorStore } from '../../store/editorStore.js';
import SaveStatus from './SaveStatus.jsx';

export default function StatusBar({ onRetrySave }) {
  const nodeCount = useEditorStore((s) => s.nodes.length);
  const edgeCount = useEditorStore((s) => s.edges.length);
  const selectedCount = useEditorStore((s) => s.nodes.filter((n) => n.selected).length + s.edges.filter((e) => e.selected).length);
  const { zoom } = useViewport();

  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t border-line bg-surface px-3 text-xs text-muted">
      <span>
        {nodeCount} {nodeCount === 1 ? 'node' : 'nodes'}
      </span>
      <span>
        {edgeCount} {edgeCount === 1 ? 'edge' : 'edges'}
      </span>
      {selectedCount > 0 ? <span>{selectedCount} selected</span> : null}
      <span>Zoom {Math.round(zoom * 100)}%</span>
      <span className="ml-auto">
        <SaveStatus onRetry={onRetrySave} compact />
      </span>
    </footer>
  );
}
