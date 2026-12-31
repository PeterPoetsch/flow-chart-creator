import { useUndoRedo } from '../../hooks/useUndoRedo.js';
import { MOD_LABEL } from '../../hooks/useKeyboardShortcuts.js';
import { useEditorStore } from '../../store/editorStore.js';
import Icon from '../common/Icon.jsx';
import ExportMenu from '../Export/ExportMenu.jsx';
import ValidationPanel from '../Validation/ValidationPanel.jsx';
import SaveStatus from './SaveStatus.jsx';

export default function TopBar({ onBack, onRetrySave, onExport, onFocusElement, theme, onToggleTheme, compact }) {
  const name = useEditorStore((s) => s.name);
  const setName = useEditorStore((s) => s.setName);
  const hasNodes = useEditorStore((s) => s.nodes.length > 0);
  const { undo, redo, canUndo, canRedo } = useUndoRedo();

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-surface pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] compact:gap-1 compact:px-[max(0.25rem,env(safe-area-inset-left))]">
      <button type="button" className="btn btn-ghost btn-icon" onClick={onBack} title="Back to library" aria-label="Back to library">
        <Icon name="back" />
      </button>
      <img src="/favicon.svg" alt="" className="h-6 w-6 compact:hidden" />
      <div className="flex min-w-0 flex-1 items-center gap-3 compact:flex-col compact:items-stretch compact:gap-0">
        <div className="w-full max-w-sm min-w-0 compact:max-w-none">
          <input
            className="h-8 w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 text-[15px] font-semibold text-ink hover:border-line focus:border-primary focus:bg-surface focus:outline-none pointer-coarse:text-base compact:h-7 compact:px-1.5 compact:text-ellipsis"
            value={name}
            maxLength={200}
            onChange={(e) => setName(e.target.value)}
            onBlur={(e) => {
              if (!e.target.value.trim()) setName('Untitled drawing');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
            }}
            aria-label="Drawing name"
            placeholder="Untitled drawing"
          />
        </div>
        <div className="min-w-24 shrink-0 compact:flex compact:h-4 compact:items-center compact:px-1.5">
          <SaveStatus onRetry={onRetrySave} compact={compact} />
        </div>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 compact:gap-0">
        <div className="flex items-center">
          <button type="button" className="btn btn-ghost btn-icon" onClick={undo} disabled={!canUndo} title={`Undo (${MOD_LABEL}+Z)`} aria-label="Undo">
            <Icon name="undo" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={redo}
            disabled={!canRedo}
            title={`Redo (${MOD_LABEL}+Shift+Z)`}
            aria-label="Redo"
          >
            <Icon name="redo" />
          </button>
        </div>
        <div className="mx-1 h-5 w-px bg-line compact:hidden" />
        <ValidationPanel onFocusElement={onFocusElement} />
        {compact ? (
          <ExportMenu onExport={onExport} disabled={!hasNodes}>
            {(close) => (
              <button type="button" role="menuitem" className="menu-item" onClick={() => (close(), onToggleTheme())}>
                <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} className="text-muted" />
              </button>
            )}
          </ExportMenu>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label="Toggle theme"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            <ExportMenu onExport={onExport} disabled={!hasNodes} />
          </>
        )}
      </div>
    </header>
  );
}
