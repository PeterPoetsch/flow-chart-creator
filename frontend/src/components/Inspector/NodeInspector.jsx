import { useEditorStore } from '../../store/editorStore.js';
import { ACCENTS, NODE_TYPE_INFO } from '../../utils/nodeCatalog.js';
import Icon from '../common/Icon.jsx';

export default function NodeInspector({ node }) {
  const updateNodeData = useEditorStore((s) => s.updateNodeData);
  const deleteElements = useEditorStore((s) => s.deleteElements);
  const info = NODE_TYPE_INFO[node.type];

  return (
    <div className="flex flex-col gap-4 p-4">
      <div>
        <label className="label" htmlFor="node-label">
          Label
        </label>
        <input
          id="node-label"
          className="input"
          value={node.data.label}
          maxLength={500}
          onChange={(e) => updateNodeData(node.id, { label: e.target.value }, 'label')}
          placeholder="Node label"
        />
      </div>
      <div>
        <label className="label" htmlFor="node-description">
          Description
        </label>
        <textarea
          id="node-description"
          className="textarea"
          rows={3}
          maxLength={2000}
          value={node.data.description ?? ''}
          onChange={(e) => updateNodeData(node.id, { description: e.target.value }, 'description')}
          placeholder="Optional short description"
        />
      </div>
      <div className="compact:hidden">
        <span className="label">Type</span>
        <div className="flex h-8 items-center rounded-md border border-line bg-surface-2 px-2.5 text-sm text-muted" aria-readonly="true">
          {info?.title ?? node.type}
        </div>
      </div>
      <div>
        <span className="label" id="accent-label">
          Accent color
        </span>
        <div className="flex flex-wrap gap-[7px]" role="radiogroup" aria-labelledby="accent-label">
          {ACCENTS.map((accent) => {
            const active = (node.data.accent ?? info?.accent) === accent;
            return (
              <button
                key={accent}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={accent}
                title={accent[0].toUpperCase() + accent.slice(1)}
                onClick={() => updateNodeData(node.id, { accent }, 'accent')}
                className={`grid h-6 w-6 pointer-coarse:h-9 pointer-coarse:w-9 place-items-center rounded-full border-2 transition ${active ? 'scale-110 border-ink' : 'border-transparent hover:scale-110'}`}
                style={{ background: `var(--accent-${accent})` }}
              >
                {active ? <Icon name="check" size={12} strokeWidth={3} className="text-white" /> : null}
              </button>
            );
          })}
        </div>
      </div>
      <button type="button" className="btn mt-2 text-danger hover:bg-danger-soft" onClick={() => deleteElements({ nodeIds: [node.id] })}>
        <Icon name="trash" /> Delete node
      </button>
    </div>
  );
}
