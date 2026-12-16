import { useUndoRedo } from '../../hooks/useUndoRedo.js';
import { MOD_LABEL } from '../../hooks/useKeyboardShortcuts.js';
import { useEditorStore } from '../../store/editorStore.js';
import Icon from '../common/Icon.jsx';
import ExportMenu from '../Export/ExportMenu.jsx';
import ValidationPanel from '../Validation/ValidationPanel.jsx';
import SaveStatus from './SaveStatus.jsx';

export default function TopBar({ onBack, onRetrySave, onExport, onFocusElement, theme, onToggleTheme }) {
  const name = useEditorStore((s) => s.name);
  const setName = useEditorStore((s) => s.setName);
  const hasNodes = useEditorStore((s) => s.nodes.length > 0);
  const { undo, redo, canUndo, canRedo } = useUndoRedo();

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-surface px-3">
      <button type="button" className="btn btn-ghost btn-icon" onClick={onBack} title="Back to library" aria-label="Back to library">
        <Icon name="back" />
      </button>
      <img src="/favicon.svg" alt="" className="hidden h-6 w-6 sm:block" />
      <input
        className="h-8 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 text-[15px] font-semibold text-ink hover:border-line focus:border-primary focus:bg-surface focus:outline-none sm:max-w-sm"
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
      <div className="ml-1 hidden min-w-24 md:block">
        <SaveStatus onRetry={onRetrySave} />
      </div>

      <div className="ml-auto flex items-center gap-1.5">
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
        <div className="mx-1 h-5 w-px bg-line" />
        <ValidationPanel onFocusElement={onFocusElement} />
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
      </div>
    </header>
  );
}
