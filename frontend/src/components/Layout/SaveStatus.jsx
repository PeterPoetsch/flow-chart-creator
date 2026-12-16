import { useEditorStore } from '../../store/editorStore.js';
import Icon from '../common/Icon.jsx';

/** 'saving' | 'saved' | 'error' as shown to the user. Pending changes count as saving. */
export function useDisplaySaveStatus() {
  return useEditorStore((s) => {
    if (s.saveStatus === 'error') return 'error';
    if (s.saveStatus === 'saving' || s.revision > s.savedRevision) return 'saving';
    return 'saved';
  });
}

export default function SaveStatus({ onRetry, compact = false }) {
  const status = useDisplaySaveStatus();
  const error = useEditorStore((s) => s.saveError);

  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-danger" role="status" title={error ?? undefined}>
        <Icon name="alert" size={14} />
        {compact ? 'Error' : 'Error saving'}
        {onRetry ? (
          <button type="button" className="ml-1 rounded px-1.5 py-0.5 underline hover:bg-danger-soft" onClick={onRetry}>
            Retry
          </button>
        ) : null}
      </span>
    );
  }
  if (status === 'saving') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted" role="status">
        <span className="h-2 w-2 animate-pulse rounded-full bg-warning" />
        Saving…
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted" role="status">
      <Icon name="check" size={14} className="text-success" />
      Saved
    </span>
  );
}
