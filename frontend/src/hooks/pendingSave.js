/**
 * Tracks a save that was started when leaving the editor, so the library can wait for
 * it before listing drawings (otherwise the preview and date could be stale).
 */
let pending = Promise.resolve();

export function trackPendingSave(promise) {
  pending = promise.catch(() => undefined);
  return promise;
}

export function waitForPendingSave() {
  return pending;
}
