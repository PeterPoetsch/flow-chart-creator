import { useMemo } from 'react';
import { useEditorStore } from '../../store/editorStore.js';
import { validateDrawing } from '../../utils/validation.js';
import Dropdown from '../common/Dropdown.jsx';
import Icon from '../common/Icon.jsx';

export function useValidationWarnings() {
  const nodes = useEditorStore((s) => s.nodes);
  const edges = useEditorStore((s) => s.edges);
  // Only structure matters, so recompute when ids, types, labels or connections change.
  const structureKey = useMemo(
    () =>
      JSON.stringify([
        nodes.map((n) => [n.id, n.type, n.data?.label]),
        edges.map((e) => [e.id, e.source, e.sourceHandle, e.target, e.targetHandle]),
      ]),
    [nodes, edges],
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => validateDrawing(nodes, edges), [structureKey]);
}

/** Non-blocking list of structural warnings, opened from the top bar. */
export default function ValidationPanel({ onFocusElement }) {
  const warnings = useValidationWarnings();
  const count = warnings.length;
  const empty = useEditorStore((s) => s.nodes.length === 0);

  return (
    <Dropdown
      label="Validation"
      panelClassName="compact:fixed compact:inset-x-2 compact:top-14"
      trigger={({ toggle, open, ...rest }) => (
        <button
          type="button"
          className={`btn ${count ? 'text-warning' : ''}`}
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          title="Check the drawing for structural issues"
          {...rest}
        >
          <Icon name={count ? 'warning' : 'check'} className={count ? '' : 'text-success'} />
          <span className="hidden lg:inline">{count ? 'Warnings' : 'Valid'}</span>
          {count ? (
            <span className="rounded-full bg-warning-soft px-1.5 text-[11px] leading-[18px] font-semibold text-warning">{count}</span>
          ) : null}
        </button>
      )}
    >
      {(close) => (
        <div className="w-80 compact:w-auto">
          <div className="flex items-center justify-between px-2.5 pt-1.5 pb-2">
            <span className="panel-title">Validation</span>
            <span className="text-[11px] text-muted">Warnings never block saving</span>
          </div>
          {empty ? (
            <p className="px-2.5 pb-2 text-sm text-muted">Add some nodes to check the structure of your drawing.</p>
          ) : count === 0 ? (
            <p className="flex items-center gap-2 px-2.5 pb-2 text-sm text-ink">
              <Icon name="check" className="text-success" /> No issues found.
            </p>
          ) : (
            <ul className="max-h-[min(20rem,60dvh)] overflow-y-auto">
              {warnings.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    className="menu-item items-start justify-start gap-2 text-[13px]"
                    disabled={!w.nodeId && !w.edgeId}
                    onClick={() => {
                      close();
                      onFocusElement(w);
                    }}
                  >
                    <Icon name="warning" size={15} className="mt-0.5 text-warning" />
                    <span>{w.message}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Dropdown>
  );
}
