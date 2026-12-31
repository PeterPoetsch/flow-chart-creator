import { useShallow } from 'zustand/react/shallow';
import { useEditorStore } from '../../store/editorStore.js';
import Icon from '../common/Icon.jsx';
import EdgeInspector from './EdgeInspector.jsx';
import NodeInspector from './NodeInspector.jsx';

function useSelection() {
  const nodes = useEditorStore(useShallow((s) => s.nodes.filter((n) => n.selected)));
  const edges = useEditorStore(useShallow((s) => s.edges.filter((e) => e.selected)));
  return { nodes, edges };
}

export function useInspectorTitle() {
  const { nodes, edges } = useSelection();
  if (nodes.length + edges.length === 0) return 'Inspector';
  if (nodes.length + edges.length > 1) return 'Selection';
  return nodes.length === 1 ? 'Node' : 'Connection';
}

/** Desktop sidebar. Small screens show the same body in a bottom sheet. */
export default function Inspector() {
  const title = useInspectorTitle();
  return (
    <aside className="flex w-72 shrink-0 flex-col overflow-y-auto border-l border-line bg-surface" aria-label="Inspector">
      <div className="border-b border-line px-4 py-3">
        <h2 className="panel-title">{title}</h2>
      </div>
      <InspectorBody />
    </aside>
  );
}

export function InspectorBody() {
  const { nodes, edges } = useSelection();
  const deleteSelection = useEditorStore((s) => s.deleteSelection);
  const duplicateSelection = useEditorStore((s) => s.duplicateSelection);
  const total = nodes.length + edges.length;

  if (total === 0) return <EmptyState />;
  if (total === 1) {
    return nodes.length === 1 ? (
      <NodeInspector key={nodes[0].id} node={nodes[0]} />
    ) : (
      <EdgeInspector key={edges[0].id} edge={edges[0]} />
    );
  }
  return (
    <div className="flex flex-col gap-3 p-4 text-sm text-ink">
      <p>
        {nodes.length} {nodes.length === 1 ? 'node' : 'nodes'} and {edges.length}{' '}
        {edges.length === 1 ? 'connection' : 'connections'} selected.
      </p>
      {nodes.length > 0 ? (
        <button type="button" className="btn" onClick={() => duplicateSelection()}>
          <Icon name="copy" /> Duplicate
        </button>
      ) : null}
      <button type="button" className="btn text-danger hover:bg-danger-soft" onClick={deleteSelection}>
        <Icon name="trash" /> Delete selection
      </button>
    </div>
  );
}

function EmptyState() {
  const tips = [
    ['Add nodes', 'Drag Start, Step, Decision or End from the left panel, or click one to drop it in the middle.'],
    ['Connect', 'Drag from the dot on the right of a node to the dot on the left of another.'],
    ['Branch', 'Decision nodes have a Yes output (right) and a No output (bottom).'],
    ['Edit', 'Select a node or arrow to change its label, description, color or line style.'],
    ['More', 'Right-click a node for Duplicate, Delete and Disconnect.'],
  ];
  return (
    <div className="p-4">
      <p className="text-sm text-muted">Nothing selected.</p>
      <ul className="mt-4 flex flex-col gap-3">
        {tips.map(([title, text]) => (
          <li key={title} className="text-[13px] leading-snug">
            <span className="font-medium text-ink">{title}.</span> <span className="text-muted">{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
