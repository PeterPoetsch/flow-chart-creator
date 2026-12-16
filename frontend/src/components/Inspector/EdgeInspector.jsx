import { useEditorStore } from '../../store/editorStore.js';
import { EDGE_STYLES } from '../../utils/nodeCatalog.js';
import Icon from '../common/Icon.jsx';

function nodeName(node, fallback) {
  if (!node) return fallback;
  return node.data?.label?.trim() || `Untitled ${node.type}`;
}

const HANDLE_NAMES = { yes: 'Yes', no: 'No' };

export default function EdgeInspector({ edge }) {
  const source = useEditorStore((s) => s.nodes.find((n) => n.id === edge.source));
  const target = useEditorStore((s) => s.nodes.find((n) => n.id === edge.target));
  const updateEdge = useEditorStore((s) => s.updateEdge);
  const deleteElements = useEditorStore((s) => s.deleteElements);
  const branch = HANDLE_NAMES[edge.sourceHandle];

  return (
    <div className="flex flex-col gap-4 p-4">
      <div>
        <label className="label" htmlFor="edge-label">
          Label
        </label>
        <input
          id="edge-label"
          className="input"
          value={edge.label ?? ''}
          maxLength={200}
          onChange={(e) => updateEdge(edge.id, { label: e.target.value }, 'label')}
          placeholder={branch ? `e.g. ${branch}` : 'Optional label'}
        />
      </div>
      <div className="grid grid-cols-1 gap-3">
        <ReadOnly label="From" value={`${nodeName(source, edge.source)}${branch ? ` (${branch})` : ''}`} />
        <ReadOnly label="To" value={nodeName(target, edge.target)} />
      </div>
      <div>
        <label className="label" htmlFor="edge-style">
          Line style
        </label>
        <select
          id="edge-style"
          className="input"
          value={edge.data?.style ?? 'smoothstep'}
          onChange={(e) => updateEdge(edge.id, { style: e.target.value }, 'style')}
        >
          {EDGE_STYLES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      <button type="button" className="btn mt-2 text-danger hover:bg-danger-soft" onClick={() => deleteElements({ edgeIds: [edge.id] })}>
        <Icon name="trash" /> Delete connection
      </button>
    </div>
  );
}

function ReadOnly({ label, value }) {
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex min-h-8 items-center rounded-md border border-line bg-surface-2 px-2.5 py-1 text-sm break-words text-muted" aria-readonly="true">
        {value}
      </div>
    </div>
  );
}
