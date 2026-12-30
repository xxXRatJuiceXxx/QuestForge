import { type KeyboardEvent, useCallback } from 'react';

interface AdventureHistoryShortcutsOptions {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function useAdventureHistoryShortcuts({ undo, redo, canUndo, canRedo }: AdventureHistoryShortcutsOptions) {
  return useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.defaultPrevented || event.repeat || event.altKey || event.nativeEvent.isComposing) return;
      if (event.ctrlKey === event.metaKey) return;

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
    [undo, redo, canUndo, canRedo],
  );
}
