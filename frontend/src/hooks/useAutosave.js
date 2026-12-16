import { useCallback, useEffect, useRef } from 'react';
import { drawingsApi } from '../api/drawings.js';
import { useEditorStore } from '../store/editorStore.js';
import { clearBackup, saveBackup } from '../utils/localBackup.js';
import { toDrawingPayload } from '../utils/serialize.js';

export const AUTOSAVE_DELAY_MS = 800;

function currentPayload() {
  return toDrawingPayload(useEditorStore.getState());
}

/**
 * Saves the drawing 800 ms after the last change, never while a node is being dragged.
 * Failed saves keep the local state and can be retried. `flush()` saves immediately
 * (used when leaving the editor and before exporting).
 */
export function useAutosave() {
  const timer = useRef(null);
  const inFlight = useRef(null);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    // Never run two saves at once; wait for the running one, then save again if needed.
    while (inFlight.current) {
      await inFlight.current.catch(() => undefined);
    }
    const state = useEditorStore.getState();
    if (!state.drawingId) return;
    if (state.revision === state.savedRevision && !state.viewportDirty) return;

    const revision = state.revision;
    const drawingId = state.drawingId;
    state.markSaving();
    const payload = currentPayload();
    const run = drawingsApi.save(drawingId, payload);
    inFlight.current = run;
    try {
      const saved = await run;
      if (useEditorStore.getState().revision === revision) clearBackup(drawingId);
      if (useEditorStore.getState().drawingId === drawingId) {
        useEditorStore.getState().markSaved(revision, saved);
      }
    } catch (error) {
      // Keep the latest local state in the browser until a save succeeds.
      saveBackup(drawingId, useEditorStore.getState().drawingId === drawingId ? currentPayload() : payload);
      if (useEditorStore.getState().drawingId === drawingId) {
        useEditorStore.getState().markSaveError(error);
      }
      throw error;
    } finally {
      inFlight.current = null;
    }
  }, []);

  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const s = useEditorStore.getState();
      if (s.isDragging) return; // drag stop marks the drawing dirty and reschedules
      save().then(
        () => {
          const after = useEditorStore.getState();
          if (after.revision > after.savedRevision) schedule();
        },
        () => undefined,
      );
    }, AUTOSAVE_DELAY_MS);
  }, [save]);

  // Watch the revision counter and drag state.
  useEffect(() => {
    const unsubscribe = useEditorStore.subscribe((s, prev) => {
      const changed = s.revision !== prev.revision;
      const dragEnded = prev.isDragging && !s.isDragging;
      if (s.isDragging) {
        clearTimeout(timer.current);
        return;
      }
      if ((changed || dragEnded) && s.revision > s.savedRevision && s.saveStatus !== 'error') {
        schedule();
      } else if (changed && s.saveStatus === 'error') {
        // Keep trying after errors, but less eagerly.
        clearTimeout(timer.current);
        timer.current = setTimeout(() => save().catch(() => undefined), AUTOSAVE_DELAY_MS * 4);
      }
    });
    return () => {
      unsubscribe();
      clearTimeout(timer.current);
    };
  }, [save, schedule]);

  // Best-effort save when the tab is closed or reloaded.
  useEffect(() => {
    const onBeforeUnload = (event) => {
      const s = useEditorStore.getState();
      if (!s.drawingId) return;
      const dirty = s.revision > s.savedRevision || s.viewportDirty;
      if (!dirty) return;
      if (s.revision > s.savedRevision) saveBackup(s.drawingId, currentPayload());
      drawingsApi.save(s.drawingId, currentPayload(), { keepalive: true }).catch(() => undefined);
      // Only warn when the last save failed; otherwise the keepalive request covers it.
      if (s.saveStatus === 'error') {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    const onHidden = () => {
      if (document.visibilityState === 'hidden') save().catch(() => undefined);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [save]);

  const flush = useCallback(() => save(), [save]);
  const retry = useCallback(() => save().catch(() => undefined), [save]);
  return { flush, retry };
}
