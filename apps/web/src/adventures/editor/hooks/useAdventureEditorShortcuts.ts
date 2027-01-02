import { type KeyboardEvent, useCallback } from 'react';

interface AdventureEditorShortcutsOptions {
  undo: () => void;
  redo: () => void;
  requestSave: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function useAdventureEditorShortcuts({ undo, redo, requestSave, canUndo, canRedo }: AdventureEditorShortcutsOptions) {
  return useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.defaultPrevented || event.altKey || event.nativeEvent.isComposing) return;
      if (event.ctrlKey === event.metaKey) return;
      const isSave = event.code === 'KeyS' && !event.shiftKey;
      if (isSave) {
        event.preventDefault();
        if (!event.repeat) requestSave();
        return;
      }
      if (event.repeat) return;
      const target = event.target;
      if (target instanceof Element) {
        const editable = target.closest('[contenteditable]');
        if (target.closest('input, textarea, select') || (editable && editable.getAttribute('contenteditable')?.toLowerCase() !== 'false')) return;
      }
      const isUndo = event.code === 'KeyZ' && !event.shiftKey;
      const isRedo = (event.code === 'KeyZ' && event.shiftKey) || (event.code === 'KeyY' && event.ctrlKey && !event.shiftKey);
      if (!isUndo && !isRedo) return;
      event.preventDefault();
      if (isUndo && canUndo) undo();
      if (isRedo && canRedo) redo();
    },
    [undo, redo, requestSave, canUndo, canRedo],
  );
}
