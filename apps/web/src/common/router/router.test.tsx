import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, matchRoutes, useLocation } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { appRouteTree, createAppRoutes } from '@web/common/router/router.config.tsx';
import { AppRoutes } from '@web/common/router/router.view.tsx';
import type { AppRoutesOptions } from '@web/common/router/router.types.ts';
import { authStore } from '@web/auth/auth.store.ts';
import { deferred } from '@web/test/deferred.ts';
import type { AdventureDraft } from '@web/common/api/adventure/draft/adventure-draft.types.ts';

const user = { id: '36a5de55-4d9b-444f-8aa9-5d6e304c125a', displayName: 'Следопыт', sessionId: '4a42c8a9-9bd1-4f20-9568-60ed06213c29' };
const adventure = {
  id: '0410a212-46e7-437e-82b5-11538a1848fc',
  ownerId: user.id,
  title: 'Кузница',
  description: 'Найти кузницу',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const fetchMock = vi.fn<typeof fetch>();
const draftPath = '/api/adventures/' + adventure.id + '/draft';
const editorPath = '/adventures/' + adventure.id + '/editor';
const emptyDraft: AdventureDraft = { draftRevision: 0, scenes: [], transitions: [] };
function Location() {
  return <output aria-label="Текущий путь">{useLocation().pathname}</output>;
}
function options(authenticated = true): AppRoutesOptions {
  return {
    user: authenticated ? user : null,
    onSignIn: vi.fn().mockResolvedValue(undefined),
    onSignUp: vi.fn().mockResolvedValue(undefined),
    onSignOut: vi.fn().mockResolvedValue(undefined),
  };
}
function mount(path: string, authenticated = true) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes routes={createAppRoutes(options(authenticated))} />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { queryClient, actor: userEvent.setup() };
}
beforeEach(() => {
  authStore.setAccessToken('access-token');
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('nested route tree', () => {
  it('uses the parent path with the relative create child and supports an index route', () => {
    const routes = createAppRoutes(options());
    expect(
      matchRoutes(routes, '/adventures/create')
        ?.map(({ route }) => route.path)
        .filter(Boolean),
    ).toEqual([appRouteTree.authenticated.children.adventures.path, 'create']);
    expect(matchRoutes(routes, '/adventures')?.at(-1)?.route.index).toBe(true);
  });
  it('renders the create form from a direct nested URL without a navigate prop', () => {
    mount('/adventures/create');
    expect(screen.getByLabelText('Название приключения')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Создать новое приключение' })).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('injects navigation into the index page and opens its child route', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([adventure]));
    const { actor } = mount('/adventures');
    expect(await screen.findByText(adventure.title)).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Создать новое приключение' }));
    expect(screen.getByLabelText('Текущий путь')).toHaveTextContent('/adventures/create');
    expect(screen.getByLabelText('Название приключения')).toBeInTheDocument();
    expect(screen.queryByText(adventure.title)).not.toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/adventures');
  });
  it('returns to the parent list after saving and reads the created adventure', async () => {
    fetchMock.mockImplementation(async (url, init) => {
      if (url !== '/api/adventures') throw new Error('Unexpected request: ' + String(url));
      return init?.method === 'POST' ? Response.json(adventure, { status: 201 }) : Response.json([adventure]);
    });
    const { actor } = mount('/adventures/create');
    await actor.type(screen.getByLabelText('Название приключения'), '  Кузница  ');
    await actor.type(screen.getByLabelText('Описание'), '  Найти кузницу  ');
    await actor.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByText(adventure.title)).toBeInTheDocument();
    expect(screen.getByLabelText('Текущий путь').textContent).toBe('/adventures');
    const [, request] = fetchMock.mock.calls[0];
    expect(request?.body).toBe(JSON.stringify({ title: adventure.title, description: adventure.description }));
    expect(new Headers(request?.headers).get('Content-Type')).toBe('application/json');
  });
  it('keeps the form and nested URL on a failed save', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ message: 'Unavailable' }, { status: 503 }));
    const { actor } = mount('/adventures/create');
    await actor.type(screen.getByLabelText('Название приключения'), adventure.title);
    await actor.type(screen.getByLabelText('Описание'), adventure.description);
    await actor.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось сохранить приключение');
    expect(screen.getByLabelText('Текущий путь')).toHaveTextContent('/adventures/create');
  });
  it.each(['/adventures', '/adventures/create', '/adventures/' + adventure.id + '/edit', editorPath])('redirects a guest from %s to sign-in', async (path) => {
    mount(path, false);
    expect(await screen.findByLabelText('Пароль')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Текущий путь')).toHaveTextContent('/signIn'));
    expect(screen.queryByLabelText('Название приключения')).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('preserves the fallback for an unknown nested URL', async () => {
    mount('/adventures/unknown');
    expect(await screen.findByText(user.displayName)).toBeInTheDocument();
    expect(screen.getByLabelText('Текущий путь')).toHaveTextContent('/myProfile');
  });
});

describe('adventure editor route', () => {
  it('opens the selected draft from the card and links back to the list', async () => {
    fetchMock.mockImplementation(async (url) => {
      if (url === '/api/adventures') return Response.json([adventure]);
      if (url === draftPath) return Response.json(emptyDraft);
      throw new Error('Unexpected request: ' + String(url));
    });
    const { actor } = mount('/adventures');

    await actor.click(await screen.findByRole('link', { name: 'Редактор сцен: Кузница' }));
    expect(await screen.findByRole('heading', { name: 'Редактор приключения' })).toBeVisible();
    expect(await screen.findByText('Черновик пока пуст')).toBeVisible();
    expect(screen.getByLabelText('Текущий путь')).toHaveTextContent(editorPath);
    const draftRequest = fetchMock.mock.calls.find(([url]) => url === draftPath);
    expect(draftRequest?.[1]?.method).toBe('GET');
    expect(new Headers(draftRequest?.[1]?.headers).get('Authorization')).toBe('Bearer access-token');

    await actor.click(screen.getByRole('link', { name: 'К приключениям' }));
    expect(await screen.findByRole('heading', { name: 'Мои приключения' })).toBeVisible();
  });

  it('shows loading and then mounts custom nodes from a directly opened draft', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    mount(editorPath);
    expect(screen.getByText('Загрузка...')).toBeVisible();

    pending.resolve(
      Response.json({
        ...emptyDraft,
        scenes: [
          {
            id: 'a0000000-0000-4000-8000-000000000001',
            sceneType: 'START',
            name: 'Ворота крепости',
            description: null,
            coordinateX: -16.5,
            coordinateY: 20,
          },
        ],
      } satisfies AdventureDraft),
    );

    expect(await screen.findByText('Ворота крепости')).toBeInTheDocument();
    expect(screen.getByText('Начало')).toBeInTheDocument();
    expect(screen.queryByText('Загрузка...')).not.toBeInTheDocument();
  });

  it.each([
    { scenario: 'an HTTP failure', response: () => Response.json({}, { status: 503 }) },
    { scenario: 'a malformed draft', response: () => Response.json({ ...emptyDraft, scenes: null }) },
  ])('offers a retry after $scenario', async ({ response }) => {
    fetchMock.mockResolvedValueOnce(response()).mockResolvedValueOnce(Response.json(emptyDraft));
    const { actor } = mount(editorPath);

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить черновик');
    await actor.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await screen.findByText('Черновик пока пуст')).toBeVisible();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([draftPath, draftPath]);
  });

  it('rejects a malformed route ID without issuing a draft request', () => {
    mount('/adventures/invalid/editor');
    expect(screen.getByRole('alert')).toHaveTextContent('Некорректный ID приключения');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
