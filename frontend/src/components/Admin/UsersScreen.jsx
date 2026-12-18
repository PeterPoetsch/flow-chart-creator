import { useCallback, useEffect, useState } from 'react';
import { adminApi, inviteLink } from '../../api/admin.js';
import { navigate } from '../../hooks/useHashRoute.js';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import Dropdown from '../common/Dropdown.jsx';
import Icon from '../common/Icon.jsx';
import Modal from '../common/Modal.jsx';
import AdminBadge from './AdminBadge.jsx';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const formatDate = (iso) => (iso ? dateFormat.format(new Date(iso)) : '—');

/** Admin area: invite people by email and manage their passkeys. No email is sent; share the link yourself. */
export default function UsersScreen({ theme, onToggleTheme }) {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [email, setEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [issued, setIssued] = useState(null); // { email, token, expiresAt }
  const [confirm, setConfirm] = useState(null); // { title, message, label, danger, run }
  const [passkeysOf, setPasskeysOf] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setUsers(await adminApi.listUsers());
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    document.title = 'Users · FlowSketch Admin';
    load();
  }, [load]);

  const invite = async (e) => {
    e.preventDefault();
    setInviting(true);
    setActionError(null);
    try {
      const { user, inviteToken } = await adminApi.createUser(email.trim());
      setIssued({ email: user.email, token: inviteToken, expiresAt: user.invite?.expiresAt });
      setEmail('');
      await load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setInviting(false);
    }
  };

  const run = async (action) => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      await load();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const reinvite = (u) =>
    run(async () => {
      const { inviteToken, user } = await adminApi.reinvite(u.id);
      setIssued({ email: user.email, token: inviteToken, expiresAt: user.invite?.expiresAt });
    });

  return (
    <div className="min-h-full bg-app">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-3">
          <button type="button" className="btn btn-ghost btn-icon" onClick={() => navigate('/')} title="All drawings" aria-label="All drawings">
            <Icon name="back" />
          </button>
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <h1 className="text-[17px] font-semibold tracking-tight text-ink">Users</h1>
          <AdminBadge />
          <button type="button" className="btn btn-ghost btn-icon ml-auto" onClick={onToggleTheme} title="Toggle theme" aria-label="Toggle theme">
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <form onSubmit={invite} className="rounded-xl border border-line bg-surface p-5 shadow-panel">
          <label htmlFor="invite-email" className="label">
            Invite someone
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="invite-email"
              type="email"
              required
              className="input min-w-0 flex-1"
              placeholder="name@company.com"
              value={email}
              maxLength={254}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={inviting || !email.trim()}>
              <Icon name="plus" /> Create invite link
            </button>
          </div>
          <p className="mt-2 text-xs text-muted">
            No email is sent. Copy the link and give it to the person; they open it and create a passkey. Their
            drawings are visible only to them and to you.
          </p>
        </form>

        {actionError ? (
          <div role="alert" className="mt-5 flex items-center gap-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
            <Icon name="alert" /> {actionError}
            <button type="button" className="ml-auto text-xs underline" onClick={() => setActionError(null)}>
              Dismiss
            </button>
          </div>
        ) : null}

        <section className="mt-8">
          {error ? (
            <div className="mt-10 text-center">
              <p className="text-sm text-danger">{error}</p>
              <button type="button" className="btn mt-4" onClick={load}>
                <Icon name="retry" /> Try again
              </button>
            </div>
          ) : users === null ? (
            <div className="h-40 animate-pulse rounded-xl border border-line bg-surface" aria-busy="true" />
          ) : users.length === 0 ? (
            <p className="mt-10 text-center text-sm text-muted">No users yet. Invite someone above.</p>
          ) : (
            <div className="rounded-xl border border-line bg-surface shadow-panel">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Email</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Last sign-in</th>
                    <th className="px-4 py-2.5 text-right font-medium">Drawings</th>
                    <th className="w-12 px-2 py-2.5">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-3 font-medium text-ink">{u.email}</td>
                      <td className="px-4 py-3">
                        <UserStatus user={u} />
                      </td>
                      <td className="px-4 py-3 text-muted">{formatDate(u.lastLoginAt)}</td>
                      <td className="px-4 py-3 text-right text-muted tabular-nums">{u.drawingCount}</td>
                      <td className="px-2 py-2 text-right">
                        <UserActions
                          user={u}
                          disabled={busy}
                          onReinvite={() => reinvite(u)}
                          onPasskeys={() => setPasskeysOf(u)}
                          onSignOut={() =>
                            setConfirm({
                              title: 'Sign out everywhere?',
                              message: `${u.email} is signed out on every device and must sign in again with a passkey.`,
                              label: 'Sign out',
                              run: () => adminApi.signOutEverywhere(u.id),
                            })
                          }
                          onDelete={() =>
                            setConfirm({
                              title: 'Delete user?',
                              message: `${u.email} can no longer sign in. Their ${u.drawingCount} drawing(s) are kept and stay visible to you; you can give them to another user.`,
                              label: 'Delete user',
                              danger: true,
                              run: () => adminApi.deleteUser(u.id),
                            })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {issued ? <InviteLinkDialog issued={issued} onClose={() => setIssued(null)} /> : null}
      {passkeysOf ? (
        <PasskeysDialog
          user={users?.find((u) => u.id === passkeysOf.id) ?? passkeysOf}
          busy={busy}
          onRemove={(p) => run(() => adminApi.removePasskey(passkeysOf.id, p.id))}
          onClose={() => setPasskeysOf(null)}
        />
      ) : null}
      {confirm ? (
        <ConfirmDialog
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.label}
          danger={confirm.danger}
          busy={busy}
          onConfirm={() => run(confirm.run)}
          onCancel={() => setConfirm(null)}
        />
      ) : null}
    </div>
  );
}

function UserStatus({ user }) {
  const count = user.passkeys.length;
  const pill = 'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium';
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {count > 0 ? (
        <span className={`${pill} bg-primary-soft text-primary`}>
          {count} {count === 1 ? 'passkey' : 'passkeys'}
        </span>
      ) : null}
      {user.invite ? (
        user.invite.expired ? (
          <span className={`${pill} bg-danger-soft text-danger`}>Invite expired</span>
        ) : (
          <span className={`${pill} bg-warning-soft text-warning`} title={`Valid until ${formatDate(user.invite.expiresAt)}`}>
            Invite open
          </span>
        )
      ) : null}
      {count === 0 && !user.invite ? <span className="text-xs text-muted">No passkey</span> : null}
    </div>
  );
}

function UserActions({ user, disabled, onReinvite, onPasskeys, onSignOut, onDelete }) {
  return (
    <Dropdown
      label={`Actions for ${user.email}`}
      align="right"
      trigger={({ toggle, open, ...rest }) => (
        <button
          type="button"
          className={`btn btn-ghost btn-icon h-7 ${open ? 'bg-surface-2' : ''}`}
          onClick={toggle}
          disabled={disabled}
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
          <MenuButton icon="copy" onClick={() => (close(), onReinvite())}>
            New invite link
          </MenuButton>
          <MenuButton icon="edit" onClick={() => (close(), onPasskeys())}>
            Passkeys…
          </MenuButton>
          <MenuButton icon="disconnect" onClick={() => (close(), onSignOut())}>
            Sign out everywhere
          </MenuButton>
          <div className="my-1 h-px bg-line" />
          <MenuButton icon="trash" danger onClick={() => (close(), onDelete())}>
            Delete user
          </MenuButton>
        </>
      )}
    </Dropdown>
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

function InviteLinkDialog({ issued, onClose }) {
  const link = inviteLink(issued.token);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      document.getElementById('invite-link')?.select();
    }
  };
  return (
    <Modal
      title={`Invite link for ${issued.email}`}
      onClose={onClose}
      width="max-w-lg"
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      }
    >
      <p>
        Send this link to {issued.email} yourself, for example in a chat. It works once
        {issued.expiresAt ? `, until ${formatDate(issued.expiresAt)}` : ''}. It is shown only now; you can always create
        a new one.
      </p>
      <div className="mt-3 flex gap-2">
        <input id="invite-link" className="input font-mono text-xs" readOnly value={link} onFocus={(e) => e.target.select()} />
        <button type="button" className="btn shrink-0" onClick={copy} data-autofocus>
          <Icon name={copied ? 'check' : 'copy'} /> {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </Modal>
  );
}

function PasskeysDialog({ user, busy, onRemove, onClose }) {
  return (
    <Modal
      title={`Passkeys of ${user.email}`}
      onClose={onClose}
      width="max-w-lg"
      footer={
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      }
    >
      {user.passkeys.length === 0 ? (
        <p>No passkeys. Create a new invite link so they can add one.</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {user.passkeys.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="font-medium text-ink">
                  Passkey {i + 1} {p.backedUp ? <span className="text-xs font-normal text-muted">· synced</span> : null}
                </div>
                <div className="text-xs">
                  Added {formatDate(p.createdAt)} · last used {formatDate(p.lastUsedAt)}
                </div>
              </div>
              <button type="button" className="btn btn-ghost text-danger" disabled={busy} onClick={() => onRemove(p)}>
                <Icon name="trash" /> Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
