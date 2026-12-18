import Dropdown from '../common/Dropdown.jsx';
import Icon from '../common/Icon.jsx';
import DrawingPreview from './DrawingPreview.jsx';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function formatEdited(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return 'Edited just now';
  if (diff < 3_600_000) return `Edited ${Math.floor(diff / 60_000)} min ago`;
  return `Edited ${dateFormat.format(date)}`;
}

export default function DrawingCard({ drawing, onOpen, onRename, onDuplicate, onExportJson, onDelete, onChangeOwner }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-panel transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop">
      <button
        type="button"
        onClick={onOpen}
        className="relative block aspect-[16/10] w-full bg-canvas focus:outline-none"
        aria-label={`Open ${drawing.name}`}
      >
        <span className="absolute inset-3 block">
          <DrawingPreview preview={drawing.preview} />
        </span>
      </button>
      <div className="flex items-start gap-2 border-t border-line px-3.5 py-3">
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left focus:outline-none">
          <h3 className="truncate text-sm font-semibold text-ink" title={drawing.name}>
            {drawing.name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted">
            {formatEdited(drawing.updatedAt)} · {drawing.nodeCount} {drawing.nodeCount === 1 ? 'node' : 'nodes'}
          </p>
          {onChangeOwner ? (
            <p className="mt-0.5 truncate text-xs text-muted" title="Owner">
              {drawing.ownerEmail ?? (drawing.ownerId ? 'Deleted user' : 'Admin only')}
            </p>
          ) : null}
        </button>
        <Dropdown
          label={`Actions for ${drawing.name}`}
          trigger={({ toggle, open, ...rest }) => (
            <button
              type="button"
              className={`btn btn-ghost btn-icon -mr-1.5 h-7 ${open ? 'bg-surface-2' : ''}`}
              onClick={toggle}
              aria-haspopup="menu"
              aria-expanded={open}
              {...rest}
            >
              <Icon name="more" />
            </button>
          )}
        >
          {(close) => (
            <>
              <MenuButton icon="open" onClick={() => (close(), onOpen())}>
                Open
              </MenuButton>
              <MenuButton icon="edit" onClick={() => (close(), onRename())}>
                Rename
              </MenuButton>
              <MenuButton icon="copy" onClick={() => (close(), onDuplicate())}>
                Duplicate
              </MenuButton>
              <MenuButton icon="download" onClick={() => (close(), onExportJson())}>
                Export JSON
              </MenuButton>
              {onChangeOwner ? (
                <MenuButton icon="open" onClick={() => (close(), onChangeOwner())}>
                  Change owner…
                </MenuButton>
              ) : null}
              <div className="my-1 h-px bg-line" />
              <MenuButton icon="trash" danger onClick={() => (close(), onDelete())}>
                Delete
              </MenuButton>
            </>
          )}
        </Dropdown>
      </div>
    </article>
  );
}

function MenuButton({ icon, danger, children, ...rest }) {
  return (
    <button type="button" role="menuitem" className={`menu-item justify-start gap-2 ${danger ? 'text-danger' : ''}`} {...rest}>
      <Icon name={icon} size={15} className={danger ? '' : 'text-muted'} />
      {children}
    </button>
  );
}
