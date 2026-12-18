/**
 * Keeps unsaved drawing state in localStorage when the server cannot be reached, so
 * nothing is lost if the user leaves or the tab closes before a save succeeds.
 */
const PREFIX = 'flowsketch-unsaved-';

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function saveBackup(drawingId, payload) {
  try {
    storage()?.setItem(PREFIX + drawingId, JSON.stringify({ savedAt: new Date().toISOString(), payload }));
  } catch {
    // quota exceeded or storage disabled; nothing more we can do
  }
}

export function clearBackup(drawingId) {
  try {
    storage()?.removeItem(PREFIX + drawingId);
  } catch {
    // ignore
  }
}

/** Returns a backup that is newer than the server version, discarding stale ones. */
export function readBackup(drawingId, serverUpdatedAt) {
  try {
    const raw = storage()?.getItem(PREFIX + drawingId);
    if (!raw) return null;
    const backup = JSON.parse(raw);
    if (!backup?.payload || !Array.isArray(backup.payload.nodes)) throw new Error('invalid');
    if (serverUpdatedAt && Date.parse(backup.savedAt) <= Date.parse(serverUpdatedAt)) {
      clearBackup(drawingId);
      return null;
    }
    return backup;
  } catch {
    clearBackup(drawingId);
    return null;
  }
}

/** Removes every unsaved-drawing backup (on sign-out, so the next person on this browser sees none). */
export function clearAllBackups() {
  try {
    const store = storage();
    if (!store) return;
    for (const key of Object.keys(store)) if (key.startsWith(PREFIX)) store.removeItem(key);
  } catch {
    // ignore
  }
}
