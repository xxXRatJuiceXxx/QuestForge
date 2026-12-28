import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdventureEditor } from '@web/adventures/components/editor/AdventureEditor.tsx';
import { SCENE_DRAG_MIME_TYPE } from '@web/adventures/model/adventure-editor.constants.ts';
import { stubResizeObserver } from '@web/test/stubResizeObserver.ts';

function mountEmptyEditor() {
  const { container } = render(<AdventureEditor adventureDraft={{ draftRevision: 0, scenes: [], transitions: [] }} />);
  const canvas = container.querySelector('.react-flow');
  if (!canvas) throw new Error('Editor canvas was not mounted');
  return canvas;
}

describe('AdventureEditor interactions', () => {
  beforeEach(stubResizeObserver);

  it('adds scenes and endings from accessible palette buttons', async () => {
    mountEmptyEditor();
    const user = userEvent.setup();
    const sceneButton = screen.getByRole('button', { name: 'Добавить сцену' });

    sceneButton.focus();
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Добавить финал' }));
    expect(screen.getAllByText('Начало приключения')).toHaveLength(1);
    expect(screen.getByText('Новая сцена')).toBeInTheDocument();
    expect(screen.getByText('Конец приключения')).toBeInTheDocument();
  });

  it('shares the palette drag payload with the canvas and inserts the dropped scene', () => {
    const canvas = mountEmptyEditor();
    const dataTransfer = { setData: vi.fn(), effectAllowed: 'none' };
    fireEvent.dragStart(screen.getByRole('button', { name: 'Добавить сцену' }), { dataTransfer });

    expect(dataTransfer.setData).toHaveBeenCalledWith(SCENE_DRAG_MIME_TYPE, 'SCENE');
    expect(dataTransfer.effectAllowed).toBe('copy');
    const dropData = { types: [SCENE_DRAG_MIME_TYPE], getData: vi.fn().mockReturnValue('SCENE'), dropEffect: 'none' };
    fireEvent.dragOver(canvas, { dataTransfer: dropData });
    expect(dropData.dropEffect).toBe('copy');
    const drop = createEvent.drop(canvas, { dataTransfer: dropData });
    Object.defineProperties(drop, { clientX: { value: 250 }, clientY: { value: 150 } });
    fireEvent(canvas, drop);
    expect(dropData.getData).toHaveBeenCalledWith(SCENE_DRAG_MIME_TYPE);
    expect(screen.getByText('Новая сцена')).toBeInTheDocument();
  });

  it('ignores external payloads and refuses to add a second START by drop', () => {
    const canvas = mountEmptyEditor();
    const external = { types: ['text/plain'], dropEffect: 'none', getData: vi.fn().mockReturnValue('') };
    fireEvent.dragOver(canvas, { dataTransfer: external });
    fireEvent.drop(canvas, { dataTransfer: external });
    fireEvent.drop(canvas, { dataTransfer: { getData: vi.fn().mockReturnValue('START') } });

    expect(external.dropEffect).toBe('none');
    expect(screen.getAllByText('Начало приключения')).toHaveLength(1);
    expect(screen.queryByText('Новая сцена')).not.toBeInTheDocument();
  });
});
