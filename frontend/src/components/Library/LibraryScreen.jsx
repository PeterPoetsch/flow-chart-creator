import { useCallback, useEffect, useMemo, useState } from 'react';
import { IS_ADMIN } from '../../api/client.js';
import { drawingsApi } from '../../api/drawings.js';
import { navigate } from '../../hooks/useHashRoute.js';
import { waitForPendingSave } from '../../hooks/pendingSave.js';
import AdminBadge from '../Admin/AdminBadge.jsx';
import OwnerDialog from '../Admin/OwnerDialog.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import Dropdown from '../common/Dropdown.jsx';
import Icon from '../common/Icon.jsx';
import PromptDialog from '../common/PromptDialog.jsx';
import { downloadJson } from '../../utils/importDiagram.js';
import { safeFilename } from '../../utils/filename.js';
import DrawingGrid from './DrawingGrid.jsx';
import ImportDialog from './ImportDialog.jsx';
import EmptyLibrary from './EmptyLibrary.jsx';

export default function LibraryScreen({ theme, onToggleTheme, account, onSignOut }) {
  const [drawings, setDrawings] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [transferring, setTransferring] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState(null);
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
    document.title = IS_ADMIN ? 'All drawings · FlowSketch Admin' : 'FlowSketch';
  }, []);

  const filtered = useMemo(() => {
    if (!drawings) return [];
    const q = query.trim().toLowerCase();
    return q
      ? drawings.filter((d) => d.name.toLowerCase().includes(q) || (d.ownerEmail ?? '').toLowerCase().includes(q))
      : drawings;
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

  /** Creates the drawing, then stores the imported content; removes it again if that fails. */
  const importDrawing = async ({ name, description, viewport, nodes, edges }) => {
    setBusy(true);
    setImportError(null);
    let created = null;
    try {
      created = await drawingsApi.create({ name });
      await drawingsApi.save(created.id, { name, description, viewport, nodes, edges });
      setImporting(false);
      navigate(`/d/${created.id}`);
    } catch (e) {
      if (created) await drawingsApi.remove(created.id).catch(() => undefined);
      setImportError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const exportJson = async (d) => {
    try {
      const drawing = await drawingsApi.get(d.id);
      downloadJson(drawing, safeFilename(drawing.name, 'json'));
    } catch (e) {
      setActionError(e.message);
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

  const transfer = async (ownerId) => {
    setBusy(true);
    try {
      await drawingsApi.transfer(transferring.id, ownerId);
      setTransferring(null);
      await load();
    } catch (e) {
      setActionError(e.message);
      setTransferring(null);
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
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-6 py-3">
          <div className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-7 w-7" />
            <h1 className="text-[17px] font-semibold tracking-tight text-ink">FlowSketch</h1>
            {IS_ADMIN ? <AdminBadge /> : null}
          </div>
          {IS_ADMIN ? (
            <a href="#/users" className="btn btn-ghost">
              Users
            </a>
          ) : null}
          <div className="relative ml-auto w-full max-w-xs sm:w-72">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              className="input pl-8"
              placeholder={IS_ADMIN ? 'Search drawings or owners' : 'Search drawings'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={IS_ADMIN ? 'Search drawings by name or owner' : 'Search drawings by name'}
            />
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onToggleTheme} title="Toggle theme" aria-label="Toggle theme">
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setImportError(null);
              setImporting(true);
            }}
          >
            <Icon name="upload" /> Import
          </button>
          <button type="button" className="btn btn-primary" onClick={create} disabled={creating}>
            <Icon name="plus" /> New drawing
          </button>
          {account?.email ? <AccountMenu email={account.email} onSignOut={onSignOut} /> : null}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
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
                onExportJson={exportJson}
                onDelete={(d) => setDeleting(d)}
                onChangeOwner={IS_ADMIN ? (d) => setTransferring(d) : undefined}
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
      {importing ? (
        <ImportDialog busy={busy} error={importError} onImport={importDrawing} onCancel={() => setImporting(false)} />
      ) : null}
      {transferring ? (
        <OwnerDialog drawing={transferring} busy={busy} onSubmit={transfer} onCancel={() => setTransferring(null)} />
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

function AccountMenu({ email, onSignOut }) {
  return (
    <Dropdown
      label="Account"
      trigger={({ toggle, open, ...rest }) => (
        <button
          type="button"
          className={`grid h-8 w-8 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary uppercase ${open ? 'ring-2 ring-primary/40' : ''}`}
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          title={email}
          {...rest}
        >
          {email[0]}
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="max-w-64 truncate px-3 py-2 text-xs text-muted">Signed in as {email}</div>
          <div className="my-1 h-px bg-line" />
          <button type="button" role="menuitem" className="menu-item justify-start gap-2" onClick={() => (close(), onSignOut())}>
            <Icon name="disconnect" size={15} className="text-muted" />
            Sign out
          </button>
        </>
      )}
    </Dropdown>
  );
}
