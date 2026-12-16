import { useEditorStore } from '../store/editorStore.js';

/** Undo/redo actions and availability for toolbar buttons. */
export function useUndoRedo() {
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const canUndo = useEditorStore((s) => s.history.past.length > 0);
  const canRedo = useEditorStore((s) => s.history.future.length > 0);
  return { undo, redo, canUndo, canRedo };
}
