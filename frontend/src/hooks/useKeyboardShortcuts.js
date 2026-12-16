import { useEffect } from 'react';
import { useEditorStore } from '../store/editorStore.js';

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const MOD_LABEL = isMac ? '⌘' : 'Ctrl';

function isEditableTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/** Editor shortcuts: Delete, undo/redo, copy/paste, duplicate, select all, Escape. */
export function useKeyboardShortcuts({ enabled = true } = {}) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event) => {
      if (event.defaultPrevented || isEditableTarget(event.target)) return;
      const store = useEditorStore.getState();
      const mod = isMac ? event.metaKey : event.ctrlKey;
      const key = event.key.toLowerCase();

      if (!mod && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault();
        store.deleteSelection();
        return;
      }
      if (event.key === 'Escape') {
        store.clearSelection();
        return;
      }
      if (!mod) return;

      if (key === 'z' && event.shiftKey) {
        event.preventDefault();
        store.redo();
      } else if (key === 'z') {
        event.preventDefault();
        store.undo();
      } else if (key === 'y' && !isMac) {
        event.preventDefault();
        store.redo();
      } else if (key === 'c') {
        if (window.getSelection()?.toString()) return; // let the browser copy selected text
        if (store.copySelection()) event.preventDefault();
      } else if (key === 'v') {
        event.preventDefault();
        store.paste();
      } else if (key === 'd') {
        event.preventDefault();
        store.duplicateSelection();
      } else if (key === 'a') {
        event.preventDefault();
        store.selectAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
