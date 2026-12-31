import { useShallow } from 'zustand/react/shallow';
import { useEditorStore } from '../../store/editorStore.js';
import { connectOptions } from '../../utils/connectTargets.js';
import Icon from '../common/Icon.jsx';

/**
 * Floating actions for the selected element on small screens. Replaces the right-click
 * menu, which touch devices do not have, and dragging between the small handles.
 */
export default function SelectionBar({ connecting, connectHint, onConnect, onCancelConnect, onEdit }) {
  const nodes = useEditorStore(useShallow((s) => s.nodes.filter((n) => n.selected)));
  const edges = useEditorStore(useShallow((s) => s.edges.filter((e) => e.selected)));
  const { deleteSelection, duplicateSelection, disconnect } = useEditorStore.getState();
  const nodeIds = nodes.map((n) => n.id);
  const hasConnections = useEditorStore((s) => s.edges.some((e) => nodeIds.includes(e.source) || nodeIds.includes(e.target)));

  if (connecting) {
    return (
      <Bar>
        <p className="px-2.5 text-sm text-ink" role="status">
          {connectHint ?? 'Tap the node to connect to.'}
        </p>
        <button type="button" className="btn" onClick={onCancelConnect}>
          Cancel
        </button>
      </Bar>
    );
  }

  const total = nodes.length + edges.length;
  if (total === 0) return null;
  const single = total === 1;

  return (
    <Bar label="Selection actions">
      {single && nodes.length === 1
        ? connectOptions(nodes[0].type).map((option) => (
            <button
              key={option.handle}
              type="button"
              className="btn btn-ghost px-2.5 whitespace-nowrap text-primary"
              aria-label={option.label}
              onClick={() => onConnect({ nodeId: nodes[0].id, handle: option.handle })}
            >
              {option.short} <span aria-hidden="true">→</span>
            </button>
          ))
        : null}
      {single ? (
        <Action icon="edit" label="Edit" onClick={onEdit} />
      ) : (
        <span className="px-2.5 text-sm text-muted">{total} selected</span>
      )}
      {nodes.length > 0 ? <Action icon="copy" label="Duplicate" onClick={() => duplicateSelection()} /> : null}
      {nodes.length > 0 ? (
        <Action icon="disconnect" label="Disconnect" disabled={!hasConnections} onClick={() => disconnect(nodeIds)} />
      ) : null}
      <Action icon="trash" label="Delete" className="text-danger" onClick={deleteSelection} />
    </Bar>
  );
}

function Bar({ label, children }) {
  return (
    <div className="pointer-events-none absolute inset-x-2 bottom-3 z-10 flex justify-center">
      <div
        className="pointer-events-auto flex max-w-full items-center gap-0.5 rounded-xl border border-line bg-surface p-1 shadow-pop"
        role={label ? 'toolbar' : undefined}
        aria-label={label}
      >
        {children}
      </div>
    </div>
  );
}

function Action({ icon, label, className = '', ...rest }) {
  return (
    <button type="button" className={`btn btn-ghost btn-icon ${className}`} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={18} />
    </button>
  );
}
