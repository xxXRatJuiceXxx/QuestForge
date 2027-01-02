import { createElement } from 'react';
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAdventureEditorShortcuts } from '@web/adventures/editor/hooks/useAdventureEditorShortcuts.ts';

function renderShortcuts({ canUndo = true, canRedo = true } = {}) {
  const undo = vi.fn();
  const redo = vi.fn();
  const requestSave = vi.fn();

  function ShortcutScope() {
    const onKeyDown = useAdventureEditorShortcuts({ undo, redo, requestSave, canUndo, canRedo });
    return createElement(
      'div',
      { onKeyDown },
      createElement('button', { type: 'button' }, 'Canvas'),
      createElement('input', { 'aria-label': 'Scene title' }),
      createElement('textarea', { 'aria-label': 'Scene description' }),
      createElement('div', { contentEditable: true }, createElement('span', null, 'Editable child')),
    );
  }
  render(createElement(ShortcutScope));

  const keydown = (init: KeyboardEventInit, target = screen.getByRole('button', { name: 'Canvas' })) => {
    const event = createEvent.keyDown(target, init);
    fireEvent(target, event);
    return event.defaultPrevented;
  };
  return { undo, redo, requestSave, keydown };
}

describe('useAdventureEditorShortcuts', () => {
  it.each([
    { label: 'Ctrl+Z', key: { code: 'KeyZ', ctrlKey: true }, action: 'undo' },
    { label: 'Cmd+Z', key: { code: 'KeyZ', metaKey: true }, action: 'undo' },
    { label: 'Ctrl+Shift+Z', key: { code: 'KeyZ', ctrlKey: true, shiftKey: true }, action: 'redo' },
    { label: 'Cmd+Shift+Z', key: { code: 'KeyZ', metaKey: true, shiftKey: true }, action: 'redo' },
    { label: 'Ctrl+Y', key: { code: 'KeyY', ctrlKey: true }, action: 'redo' },
  ] as const)('handles $label', ({ key, action }) => {
    const shortcuts = renderShortcuts();
    expect(shortcuts.keydown(key)).toBe(true);
    expect(shortcuts[action]).toHaveBeenCalledOnce();
    expect(shortcuts[action === 'undo' ? 'redo' : 'undo']).not.toHaveBeenCalled();
  });

  it.each([
    { code: 'KeyS', ctrlKey: true },
    { code: 'KeyS', metaKey: true },
  ])('requests a save for %j without repeating', (key) => {
    const { requestSave, keydown } = renderShortcuts();
    expect(keydown(key)).toBe(true);
    expect(keydown({ ...key, repeat: true })).toBe(true);
    expect(requestSave).toHaveBeenCalledOnce();
  });

  it('lets input, textarea and nested contenteditable handle native text undo', () => {
    const { undo, redo, keydown } = renderShortcuts();
    for (const target of [screen.getByLabelText('Scene title'), screen.getByLabelText('Scene description'), screen.getByText('Editable child')]) {
      expect(keydown({ code: 'KeyZ', ctrlKey: true }, target)).toBe(false);
      expect(keydown({ code: 'KeyZ', metaKey: true, shiftKey: true }, target)).toBe(false);
    }
    expect(undo).not.toHaveBeenCalled();
    expect(redo).not.toHaveBeenCalled();
  });

  it.each([
    { code: 'KeyZ', ctrlKey: true },
    { code: 'KeyY', ctrlKey: true },
  ])('does not repeat a command while $code is held', (key) => {
    const { undo, redo, keydown } = renderShortcuts();
    keydown({ ...key, repeat: true });
    expect(undo).not.toHaveBeenCalled();
    expect(redo).not.toHaveBeenCalled();
  });

  it.each([
    { label: 'Z without a modifier', key: { code: 'KeyZ' } },
    { label: 'Ctrl+Alt+Z', key: { code: 'KeyZ', ctrlKey: true, altKey: true } },
    { label: 'Ctrl+Cmd+Z', key: { code: 'KeyZ', ctrlKey: true, metaKey: true } },
    { label: 'Ctrl+Shift+Y', key: { code: 'KeyY', ctrlKey: true, shiftKey: true } },
    { label: 'Cmd+Y', key: { code: 'KeyY', metaKey: true } },
    { label: 'Ctrl+X', key: { code: 'KeyX', ctrlKey: true } },
    { label: 'a key during IME composition', key: { code: 'KeyZ', ctrlKey: true, isComposing: true } },
  ])('ignores $label', ({ key }) => {
    const { undo, redo, keydown } = renderShortcuts();
    expect(keydown(key)).toBe(false);
    expect(undo).not.toHaveBeenCalled();
    expect(redo).not.toHaveBeenCalled();
  });

  it('does not invoke commands that are unavailable', () => {
    const { undo, redo, keydown } = renderShortcuts({ canUndo: false, canRedo: false });
    keydown({ code: 'KeyZ', ctrlKey: true });
    keydown({ code: 'KeyY', ctrlKey: true });
    expect(undo).not.toHaveBeenCalled();
    expect(redo).not.toHaveBeenCalled();
  });
});
