import { DATA_TRANSFER_TYPE, NODE_CATALOG } from '../../utils/nodeCatalog.js';
import { MOD_LABEL } from '../../hooks/useKeyboardShortcuts.js';

export function PaletteGlyph({ type }) {
  const common = 'h-7 w-10 shrink-0';
  if (type === 'decision') {
    return (
      <svg viewBox="0 0 40 28" className={common} aria-hidden="true">
        <path d="M20 2 38 14 20 26 2 14z" fill="var(--accent-amber-soft)" stroke="var(--accent-amber)" strokeWidth="1.5" />
      </svg>
    );
  }
  if (type === 'step') {
    return (
      <svg viewBox="0 0 40 28" className={common} aria-hidden="true">
        <rect x="2" y="4" width="36" height="20" rx="4" fill="var(--node-bg)" stroke="var(--node-border)" strokeWidth="1.5" />
        <rect x="2" y="4" width="4" height="20" rx="2" fill="var(--accent-blue)" />
      </svg>
    );
  }
  const accent = type === 'start' ? 'green' : 'red';
  return (
    <svg viewBox="0 0 40 28" className={common} aria-hidden="true">
      <rect x="2" y="6" width="36" height="16" rx="8" fill={`var(--accent-${accent}-soft)`} stroke={`var(--accent-${accent})`} strokeWidth="1.5" />
    </svg>
  );
}

/** Left sidebar: drag a node onto the canvas, or click to add it in the middle of the view. */
export default function NodePalette({ onAdd }) {
  return (
    <aside className="flex w-60 shrink-0 flex-col overflow-y-auto border-r border-line bg-surface" aria-label="Node palette">
      <div className="px-4 pt-4 pb-2">
        <h2 className="panel-title">Nodes</h2>
        <p className="mt-1 text-xs text-muted">Drag onto the canvas or click to add.</p>
      </div>
      <ul className="flex flex-col gap-1.5 px-3 pb-4">
        {NODE_CATALOG.map((item) => (
          <li key={item.type}>
            <button
              type="button"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(DATA_TRANSFER_TYPE, item.type);
                e.dataTransfer.setData('text/plain', item.title);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onClick={() => onAdd(item.type)}
              className="flex w-full cursor-grab items-center gap-3 rounded-lg border border-line bg-surface px-2.5 py-2.5 text-left transition hover:border-primary/50 hover:bg-surface-2 active:cursor-grabbing"
              data-testid={`palette-${item.type}`}
            >
              <PaletteGlyph type={item.type} />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{item.title}</span>
                <span className="block text-xs leading-snug text-muted">{item.description}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-auto border-t border-line px-4 py-3 text-[11px] leading-relaxed text-muted">
        <p className="panel-title mb-1.5">Shortcuts</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt><span className="kbd">Del</span></dt><dd>Delete selection</dd>
          <dt><span className="kbd">{MOD_LABEL}+Z</span></dt><dd>Undo</dd>
          <dt><span className="kbd">{MOD_LABEL}+⇧+Z</span></dt><dd>Redo</dd>
          <dt><span className="kbd">{MOD_LABEL}+C / V</span></dt><dd>Copy / paste</dd>
          <dt><span className="kbd">{MOD_LABEL}+D</span></dt><dd>Duplicate</dd>
          <dt><span className="kbd">⇧+drag</span></dt><dd>Box select</dd>
        </dl>
      </div>
    </aside>
  );
}
