import { type AdventureDraft, adventureDraftSchema } from '@questforge/adventure-core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdventureEditor } from '@web/adventures/editor/components/canvas/AdventureEditor.tsx';
import { SCENE_DRAG_MIME_TYPE } from '@web/adventures/editor/model/adventure-editor.constants.ts';
import { stubResizeObserver } from '@web/test/stubResizeObserver.ts';
import { getLocalDraft, saveLocalDraft } from '@web/adventures/editor/model/adventure-draft.storage.ts';

const adventureId = 'c0000000-0000-4000-8000-000000000001';
const userId = 'c0000000-0000-4000-8000-000000000002';
const emptyDraft: AdventureDraft = { draftRevision: 0, scenes: [], transitions: [] };

function mountEditor(draft: AdventureDraft, persistenceEnabled = false, reloadDraft = async () => draft) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  return render(
    <QueryClientProvider client={client}>
      <AdventureEditor adventureDraft={draft} adventureId={adventureId} userId={userId} reloadDraft={reloadDraft} persistenceEnabled={persistenceEnabled} />
    </QueryClientProvider>,
  );
}

function mountEmptyEditor() {
  const { container } = mountEditor(emptyDraft);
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
    mountEditor(populatedDraft);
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
    mountEditor(populatedDraft);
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

describe('AdventureEditor draft recovery', () => {
  const localSceneName = 'Локальная переправа';
  const localDraft: AdventureDraft = { ...populatedDraft, scenes: [{ ...scene, name: localSceneName }, end] };
  const fetchMock = vi.fn<typeof fetch>();

  async function advanceTime(milliseconds: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(milliseconds);
    });
  }

  function mountRecoveringEditor(draft = localDraft) {
    expect(saveLocalDraft(userId, adventureId, draft)).toBe(true);
    const { container } = mountEditor(populatedDraft, true);
    const editor = container.querySelector('.adventure-editor');
    if (!editor) throw new Error('Editor was not mounted');
    return editor;
  }

  beforeEach(() => {
    stubResizeObserver();
    vi.useFakeTimers();
    localStorage.clear();
    fetchMock.mockReset().mockImplementation((_input, request) => {
      const draft = adventureDraftSchema.parse(JSON.parse(String(request?.body)));
      return Promise.resolve(Response.json({ ...draft, draftRevision: draft.draftRevision + 1 }));
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('keeps the graph and both save paths locked while recovery is pending', async () => {
    const editor = mountRecoveringEditor();
    const backup = getLocalDraft(userId, adventureId);
    expect(screen.getByRole('dialog', { name: 'Найдена локальная копия' })).toBeVisible();
    expect(editor).toHaveAttribute('inert');
    const saveButton = screen.getByRole('button', { name: 'Сохранить изменения', hidden: true });
    expect(saveButton).toBeDisabled();
    fireEvent.click(saveButton);
    fireEvent.keyDown(editor, { code: 'KeyS', ctrlKey: true });
    fireEvent.click(screen.getByRole('button', { name: 'Добавить сцену', hidden: true }));
    fireEvent.drop(editor.querySelector('.react-flow')!, { dataTransfer: { getData: () => 'SCENE' } });
    await advanceTime(3000);

    expect(screen.getByText(scene.name)).toBeInTheDocument();
    expect(screen.queryByText('Новая сцена')).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(getLocalDraft(userId, adventureId)).toEqual(backup);
  });

  it('restores the graph with fresh history and resumes local and server autosave', async () => {
    const editor = mountRecoveringEditor();
    const originalBackup = getLocalDraft(userId, adventureId);
    fireEvent.click(screen.getByRole('button', { name: 'Восстановить локальную копию' }));

    expect(editor).not.toHaveAttribute('inert');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(localSceneName)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Отменить действие' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Повторить действие' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Сохранить изменения' })).toBeEnabled();

    await advanceTime(500);
    expect(getLocalDraft(userId, adventureId)?.savedAt).toBeGreaterThan(originalBackup!.savedAt);
    expect(fetchMock).not.toHaveBeenCalled();
    await advanceTime(1500);
    await advanceTime(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/adventures/' + adventureId + '/draft', expect.objectContaining({ method: 'PUT' }));
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual(localDraft);
    expect(getLocalDraft(userId, adventureId)).toBeNull();
  });

  it('discards the local copy, keeps the server graph and allows editing again', async () => {
    const editor = mountRecoveringEditor();
    fireEvent.click(screen.getByRole('button', { name: 'Использовать серверную копию' }));

    expect(getLocalDraft(userId, adventureId)).toBeNull();
    expect(screen.getByText(scene.name)).toBeInTheDocument();
    expect(screen.queryByText(localSceneName)).not.toBeInTheDocument();
    expect(editor).not.toHaveAttribute('inert');
    await advanceTime(3000);
    expect(getLocalDraft(userId, adventureId)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Добавить сцену' }));
    expect(screen.getByText('Новая сцена')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Отменить действие' })).toBeEnabled();
    await advanceTime(500);
    expect(getLocalDraft(userId, adventureId)?.draft.scenes).toHaveLength(3);
  });

  it('warns about a stale backup and uses the loaded server revision for manual save', async () => {
    const staleDraft = { ...localDraft, draftRevision: 0 };
    fetchMock.mockResolvedValueOnce(Response.json({ message: 'Draft changed again' }, { status: 409 }));
    const editor = mountRecoveringEditor(staleDraft);
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/следующее сохранение заменит текущий граф/);
    await advanceTime(3000);
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Восстановить с заменой' }));
    fireEvent.keyDown(editor, { code: 'KeyS', ctrlKey: true });
    await advanceTime(500);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual(localDraft);
    expect(screen.getByRole('alert')).toHaveTextContent('Конфликт версий');
    expect(getLocalDraft(userId, adventureId)?.draft).toEqual(localDraft);
  });

  it('leaves the choice open if the browser refuses to delete the local copy', () => {
    const editor = mountRecoveringEditor();
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Использовать серверную копию' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось удалить локальную копию');
    expect(editor).toHaveAttribute('inert');
    expect(getLocalDraft(userId, adventureId)?.draft).toEqual(localDraft);
  });

  it('does not save the generated start node before the first edit', async () => {
    mountEditor(emptyDraft, true);
    expect(screen.getByText('Начало приключения')).toBeInTheDocument();
    await advanceTime(2500);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(getLocalDraft(userId, adventureId)).toBeNull();
  });
});
