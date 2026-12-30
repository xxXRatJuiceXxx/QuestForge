import { createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdventureEditor } from '@web/adventures/editor/components/canvas/AdventureEditor.tsx';
import { SCENE_DRAG_MIME_TYPE } from '@web/adventures/editor/model/adventure-editor.constants.ts';
import { stubResizeObserver } from '@web/test/stubResizeObserver.ts';
import type { AdventureDraft } from '@web/common/api/adventure/draft/adventure-draft.types.ts';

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

const scene = {
  id: 'a0000000-0000-4000-8000-000000000001',
  name: 'Лесная тропа',
  sceneType: 'START',
  description: 'Слева виднеется река.',
  coordinateX: 0,
  coordinateY: 0,
} as const;
const end = {
  id: 'a0000000-0000-4000-8000-000000000002',
  name: 'Замок',
  sceneType: 'END',
  description: null,
  coordinateX: 80,
  coordinateY: 220,
} as const;
const transition = {
  id: 'a0000000-0000-4000-8000-000000000003',
  sourceSceneId: scene.id,
  targetSceneId: end.id,
  description: 'Идти к замку',
};
const populatedDraft: AdventureDraft = { draftRevision: 1, scenes: [scene, end], transitions: [transition] };

function stubCanvasLayout() {
  // JSDOM has no layout. React Flow needs measured nodes and handles before it renders an edge.
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('react-flow__handle') ? 12 : 280;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('react-flow__handle') ? 12 : 90;
  });
  vi.stubGlobal(
    'DOMMatrixReadOnly',
    class {
      m22 = 1;
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly observed = new Set<Element>();

      private readonly callback: (entries: { target: Element }[]) => void;

      constructor(callback: (entries: { target: Element }[]) => void) {
        this.callback = callback;
      }

      observe(target: Element) {
        this.observed.add(target);
        queueMicrotask(() => {
          if (this.observed.has(target)) this.callback([{ target }]);
        });
      }

      unobserve(target: Element) {
        this.observed.delete(target);
      }

      disconnect() {
        this.observed.clear();
      }
    },
  );
}

describe('AdventureEditor text editing', () => {
  beforeEach(stubCanvasLayout);

  async function editText(value: string) {
    render(<AdventureEditor adventureDraft={populatedDraft} />);
    const user = userEvent.setup();
    const display = await screen.findByRole('button', { name: value });
    await user.dblClick(display);
    return { user, field: screen.getByRole('textbox') };
  }

  it('updates the scene title in the graph', async () => {
    const { user, field } = await editText(scene.name);
    await user.clear(field);
    await user.type(field, 'Переправа{Enter}');
    expect(await screen.findByRole('button', { name: 'Переправа' })).toBeVisible();
    expect(screen.queryByRole('button', { name: scene.name })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: scene.description })).toBeVisible();
  });

  it('keeps delete shortcuts outside the text field only', async () => {
    render(<AdventureEditor adventureDraft={populatedDraft} />);
    const user = userEvent.setup();
    const title = await screen.findByRole('button', { name: end.name });
    const node = title.closest('.react-flow__node');
    if (!(node instanceof HTMLElement)) throw new Error('Final node was not mounted');
    node.focus();
    await user.keyboard('{Enter}');
    expect(node).toHaveClass('selected');

    await user.dblClick(title);
    const field = screen.getByRole('textbox');
    await user.clear(field);
    await user.type(field, 'След{Backspace}');
    expect(field).toHaveValue('Сле');
    expect(node).toBeInTheDocument();

    await user.keyboard('{Escape}');
    node.focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{Delete}');
    await waitFor(() => expect(node).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: scene.name })).toBeVisible();
  });

  it('updates the scene description with multiline text', async () => {
    const { user, field } = await editText(scene.description);
    await user.clear(field);
    await user.type(field, 'Впереди мост.{Enter}За ним замок.');
    await user.keyboard('{Control>}{Enter}{/Control}');
    const display = await screen.findByText('Впереди мост. За ним замок.');
    expect(display.textContent).toBe('Впереди мост.\nЗа ним замок.');
    await user.dblClick(display);
    expect(screen.getByRole('textbox')).toHaveValue('Впереди мост.\nЗа ним замок.');
  });

  it('clears the scene description and displays the placeholder again', async () => {
    const { user, field } = await editText(scene.description);
    await user.clear(field);
    await user.click(screen.getByRole('heading', { name: 'Элементы' }));
    expect(screen.queryByRole('button', { name: scene.description })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Добавить описание...' })).toHaveLength(2);
  });

  it('updates the label of an existing transition', async () => {
    const { user, field } = await editText(transition.description);
    await user.clear(field);
    await user.type(field, 'Перейти мост{Enter}');
    expect(await screen.findByRole('button', { name: 'Перейти мост' })).toBeVisible();
    expect(screen.queryByRole('button', { name: transition.description })).not.toBeInTheDocument();
  });

  it('restores the original transition label after Escape', async () => {
    const { user, field } = await editText(transition.description);
    await user.clear(field);
    await user.type(field, 'Отменённое действие{Escape}');
    expect(screen.getByRole('button', { name: transition.description })).toBeVisible();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText('Отменённое действие')).not.toBeInTheDocument();
  });
});
