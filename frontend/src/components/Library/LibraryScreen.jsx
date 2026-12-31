import { useCallback, useEffect, useMemo, useState } from 'react';
import { drawingsApi } from '../../api/drawings.js';
import { navigate } from '../../hooks/useHashRoute.js';
import { waitForPendingSave } from '../../hooks/pendingSave.js';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import Icon from '../common/Icon.jsx';
import PromptDialog from '../common/PromptDialog.jsx';
import DrawingGrid from './DrawingGrid.jsx';
import EmptyLibrary from './EmptyLibrary.jsx';

export default function LibraryScreen({ theme, onToggleTheme }) {
  const [drawings, setDrawings] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  const load = useCallback(async () => {
    try {
      await waitForPendingSave();
      setDrawings(await drawingsApi.list());
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    document.title = 'FlowSketch';
  }, []);

  const filtered = useMemo(() => {
    if (!drawings) return [];
    const q = query.trim().toLowerCase();
    return q ? drawings.filter((d) => d.name.toLowerCase().includes(q)) : drawings;
  }, [drawings, query]);

  const create = async () => {
    setCreating(true);
    try {
      const drawing = await drawingsApi.create();
      navigate(`/d/${drawing.id}`);
    } catch (e) {
      setActionError(e.message);
      setCreating(false);
    }
  };

  const duplicate = async (d) => {
    try {
      await drawingsApi.duplicate(d.id);
      await load();
    } catch (e) {
      setActionError(e.message);
    }
  };

  const rename = async (name) => {
    setBusy(true);
    try {
      await drawingsApi.rename(renaming.id, name);
      setRenaming(null);
      await load();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await drawingsApi.remove(deleting.id);
      setDeleting(null);
      await load();
    } catch (e) {
      setActionError(e.message);
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-full bg-app">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-6 py-3 max-sm:gap-2 max-sm:px-4">
          <div className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-7 w-7" />
            <h1 className="text-[17px] font-semibold tracking-tight text-ink">FlowSketch</h1>
          </div>
          <div className="relative ml-auto w-72 max-sm:order-last max-sm:ml-0 max-sm:w-full">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              className="input pl-8"
              placeholder="Search drawings"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search drawings by name"
            />
          </div>
          <button type="button" className="btn btn-ghost btn-icon max-sm:ml-auto" onClick={onToggleTheme} title="Toggle theme" aria-label="Toggle theme">
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <button type="button" className="btn btn-primary" onClick={create} disabled={creating}>
            <Icon name="plus" /> New drawing
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8 max-sm:px-4 max-sm:py-5">
        {actionError ? (
          <div className="mb-5 flex items-center gap-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
            <Icon name="alert" /> {actionError}
            <button type="button" className="ml-auto text-xs underline" onClick={() => setActionError(null)}>
              Dismiss
            </button>
          </div>
        ) : null}

        {error ? (
          <div className="mx-auto mt-16 max-w-md text-center">
            <p className="text-sm text-danger">{error}</p>
            <button type="button" className="btn mt-4" onClick={load}>
              <Icon name="retry" /> Try again
            </button>
          </div>
        ) : drawings === null ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5" aria-busy="true">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="aspect-[16/13] animate-pulse rounded-xl border border-line bg-surface" />
            ))}
          </div>
        ) : drawings.length === 0 ? (
          <EmptyLibrary onCreate={create} creating={creating} />
        ) : (
          <>
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-sm font-medium text-muted">
                {query.trim() ? `${filtered.length} of ${drawings.length} drawings` : `${drawings.length} ${drawings.length === 1 ? 'drawing' : 'drawings'}`}
              </h2>
            </div>
            {filtered.length === 0 ? (
              <p className="mt-12 text-center text-sm text-muted">No drawings match “{query.trim()}”.</p>
            ) : (
              <DrawingGrid
                drawings={filtered}
                onOpen={(d) => navigate(`/d/${d.id}`)}
                onRename={(d) => setRenaming(d)}
                onDuplicate={duplicate}
                onDelete={(d) => setDeleting(d)}
              />
            )}
          </>
        )}
      </main>

      {renaming ? (
        <PromptDialog
          title="Rename drawing"
          label="Name"
          initialValue={renaming.name}
          busy={busy}
          onSubmit={rename}
          onCancel={() => setRenaming(null)}
        />
      ) : null}
      {deleting ? (
        <ConfirmDialog
          title="Delete drawing?"
          message={
            <>
              “<strong className="text-ink">{deleting.name}</strong>” will be permanently deleted. This cannot be undone.
            </>
          }
          confirmLabel="Delete"
          danger
          busy={busy}
          onConfirm={remove}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </div>
  );
}
