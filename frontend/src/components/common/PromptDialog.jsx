import { useState } from 'react';
import Modal from './Modal.jsx';

/** Small dialog with a single text field (used for renaming drawings). */
export default function PromptDialog({ title, label, initialValue = '', confirmLabel = 'Save', onSubmit, onCancel, busy = false, error }) {
  const [value, setValue] = useState(initialValue);
  const trimmed = value.trim();
  const submit = (e) => {
    e.preventDefault();
    if (trimmed) onSubmit(trimmed);
  };
  return (
    <Modal title={title} onClose={onCancel}>
      <form onSubmit={submit} className="pt-1">
        <label className="label" htmlFor="prompt-input">
          {label}
        </label>
        <input
          id="prompt-input"
          className="input"
          value={value}
          maxLength={200}
          onChange={(e) => setValue(e.target.value)}
          onFocus={(e) => e.target.select()}
        />
        {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !trimmed}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
