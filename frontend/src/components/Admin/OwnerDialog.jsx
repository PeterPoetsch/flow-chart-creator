import { useEffect, useState } from 'react';
import { adminApi } from '../../api/admin.js';
import Modal from '../common/Modal.jsx';

/** Admin: give a drawing to another account (or keep it for the admin only). */
export default function OwnerDialog({ drawing, busy, onSubmit, onCancel }) {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState(null);
  const [ownerId, setOwnerId] = useState(drawing.ownerId ?? '');

  useEffect(() => {
    adminApi
      .listUsers()
      .then(setUsers)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <Modal
      title="Change owner"
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onSubmit(ownerId || null)} disabled={busy || !users}>
            Save
          </button>
        </>
      }
    >
      <p className="mb-3">
        “<strong className="text-ink">{drawing.name}</strong>” is visible to its owner and to you.
      </p>
      <label className="label" htmlFor="owner-select">
        Owner
      </label>
      <select id="owner-select" className="input" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} disabled={!users}>
        <option value="">Nobody (admin only)</option>
        {users?.map((u) => (
          <option key={u.id} value={u.id}>
            {u.email}
          </option>
        ))}
      </select>
      {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
    </Modal>
  );
}
