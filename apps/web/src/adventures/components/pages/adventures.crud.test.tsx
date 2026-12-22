import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, useLocation } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createAppRoutes } from '@web/common/router/router.config.tsx';
import { AppRoutes } from '@web/common/router/router.view.tsx';
import { EditAdventurePageElement } from '@web/adventures/components/pages/EditAdventurePage.tsx';
import { authStore } from '@web/auth/auth.store.ts';
import { deferred } from '@web/test/deferred.ts';

const user = { id: '36a5de55-4d9b-444f-8aa9-5d6e304c125a', displayName: 'Следопыт', sessionId: '4a42c8a9-9bd1-4f20-9568-60ed06213c29' };
const adventure = {
  id: '0410a212-46e7-437e-82b5-11538a1848fc',
  ownerId: user.id,
  title: 'Кузница',
  description: 'Найти кузницу',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const other = { ...adventure, id: 'ba265635-82bc-463e-a2df-406e918c9bc4', title: 'Лес', description: 'Найти выход из леса' };
const baseUrl = '/api/adventures';
const detailUrl = baseUrl + '/' + adventure.id;
const editPath = '/adventures/' + adventure.id + '/edit';
const fetchMock = vi.fn<typeof fetch>();
const clients: QueryClient[] = [];
function makeClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  clients.push(client);
  return client;
}
function Location() {
  return (
    <>
      <output aria-label="Текущий путь">{useLocation().pathname}</output>
      <Link to={'/adventures/' + other.id + '/edit'}>Другое приключение</Link>
    </>
  );
}
function mount(path = editPath, client = makeClient()) {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes routes={createAppRoutes({ user, onSignIn: vi.fn(), onSignUp: vi.fn(), onSignOut: vi.fn() })} />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { actor: userEvent.setup(), client };
}
function requests(method: string) {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === method);
}
async function loadedTitle() {
  const input = await screen.findByLabelText('Название приключения');
  expect(input).toHaveValue(adventure.title);
  return input;
}
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  authStore.setAccessToken('access-token');
  fetchMock.mockImplementation(async (url) => {
    if (url === detailUrl) return Response.json(adventure);
    if (url === baseUrl) return Response.json([adventure, other]);
    if (url === baseUrl + '/' + other.id) return Response.json(other);
    throw new Error('Unexpected request: ' + String(url));
  });
});
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

describe('edit adventure', () => {
  it('reads the id from the route, shows loading and fills the form from the response', async () => {
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    mount();
    expect(screen.getByText('Загрузка...')).toBeInTheDocument();
    expect(screen.queryByLabelText('Название приключения')).not.toBeInTheDocument();
    pending.resolve(Response.json(adventure));
    await loadedTitle();
    expect(screen.getByLabelText('Описание')).toHaveValue(adventure.description);
    expect(requests('GET')[0][0]).toBe(detailUrl);
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled();
  });
  it('navigates from the selected card to its edit route', async () => {
    const { actor } = mount('/adventures');
    const card = (await screen.findByText(adventure.title)).closest('li')!;
    await actor.click(within(card).getByRole('button', { name: 'Редактировать' }));
    await loadedTitle();
    expect(screen.getByLabelText('Текущий путь')).toHaveTextContent(editPath);
    expect(requests('GET').map(([url]) => url)).toEqual([baseUrl, detailUrl]);
  });
  it.each([
    { fields: ['title'], title: 'Новая кузница', description: adventure.description },
    { fields: ['description'], title: adventure.title, description: 'Новое описание' },
    { fields: ['title', 'description'], title: 'Новая кузница', description: 'Новое описание' },
  ])('PATCH sends only the changed fields: $fields', async ({ fields, title, description }) => {
    const updated = { ...adventure, title, description };
    let saved = false;
    fetchMock.mockImplementation(async (url, init) => {
      if (url === detailUrl && init?.method === 'PATCH') {
        saved = true;
        return Response.json(updated);
      }
      if (url === detailUrl) return Response.json(saved ? updated : adventure);
      if (url === baseUrl) return Response.json([updated, other]);
      throw new Error('Unexpected request: ' + String(url));
    });
    const { actor, client } = mount();
    const foreignKey = ['adventures', 'other-user'];
    client.setQueryData(foreignKey, [other]);
    await loadedTitle();
    for (const field of fields) {
      const input = screen.getByLabelText(field === 'title' ? 'Название приключения' : 'Описание');
      await actor.clear(input);
      await actor.type(input, '  ' + (field === 'title' ? title : description) + '  ');
    }
    await actor.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getByLabelText('Текущий путь').textContent).toBe('/adventures');
    const patch = requests('PATCH');
    expect(patch).toHaveLength(1);
    expect(patch[0][0]).toBe(detailUrl);
    expect(JSON.parse(patch[0][1]?.body as string)).toEqual(Object.fromEntries(fields.map((field) => [field, field === 'title' ? title : description])));
    expect(client.getQueryData(['adventures', user.id, adventure.id])).toEqual(updated);
    expect(requests('GET').filter(([url]) => url === detailUrl)).toHaveLength(2);
    expect(client.getQueryState(foreignKey)?.isInvalidated).toBe(false);
  });
  it('does not PATCH when edits normalize back to the original values', async () => {
    const { actor } = mount();
    const title = await loadedTitle();
    await actor.clear(title);
    await actor.type(title, '  ' + adventure.title + '  ');
    await actor.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled());
    expect(requests('PATCH')).toHaveLength(0);
    expect(screen.getByLabelText('Текущий путь')).toHaveTextContent(editPath);
  });
  it.each(['Название приключения', 'Описание'])('rejects a blank %s before sending PATCH', async (label) => {
    const { actor } = mount();
    await loadedTitle();
    const input = screen.getByLabelText(label);
    await actor.clear(input);
    await actor.type(input, '  ');
    await actor.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(requests('PATCH')).toHaveLength(0);
  });
  it('blocks duplicate save while PATCH is pending', async () => {
    const pending = deferred<Response>();
    fetchMock.mockImplementation(async (url, init) => {
      if (init?.method === 'PATCH') return pending.promise;
      return Response.json(url === detailUrl ? adventure : [adventure]);
    });
    const { actor } = mount();
    const title = await loadedTitle();
    await actor.type(title, '!');
    await actor.click(screen.getByRole('button', { name: 'Сохранить' }));
    const saving = screen.getByRole('button', { name: 'Сохранение...' });
    expect(saving).toBeDisabled();
    await actor.click(saving);
    expect(requests('PATCH')).toHaveLength(1);
    pending.resolve(Response.json({ ...adventure, title: adventure.title + '!' }));
    await waitFor(() => expect(screen.getByLabelText('Текущий путь').textContent).toBe('/adventures'));
  });
  it('preserves edits on failed PATCH and allows a successful retry', async () => {
    let saves = 0;
    const updated = { ...adventure, title: 'Исправлено' };
    fetchMock.mockImplementation(async (url, init) => {
      if (init?.method === 'PATCH') return ++saves === 1 ? Response.json({}, { status: 503 }) : Response.json(updated);
      return Response.json(url === detailUrl ? adventure : [updated]);
    });
    const { actor } = mount();
    const title = await loadedTitle();
    await actor.clear(title);
    await actor.type(title, updated.title);
    await actor.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось сохранить приключение');
    expect(title).toHaveValue(updated.title);
    expect(screen.getByLabelText('Текущий путь')).toHaveTextContent(editPath);
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeEnabled();
    await actor.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(await screen.findByText(updated.title)).toBeInTheDocument();
    expect(requests('PATCH')).toHaveLength(2);
  });
  it.each([403, 404, 503])('shows detail HTTP %i without rendering an empty edit form', async (status) => {
    fetchMock.mockResolvedValueOnce(Response.json({}, { status, statusText: 'Cannot load adventure' }));
    mount();
    expect(await screen.findByText('Не удалось загрузить приключение')).toBeInTheDocument();
    expect(screen.queryByLabelText('Название приключения')).not.toBeInTheDocument();
  });
  it('does not request the API when the route id is missing', () => {
    render(
      <QueryClientProvider client={makeClient()}>
        <EditAdventurePageElement userId={user.id} params={{ adventureId: undefined }} navigate={vi.fn()} />
      </QueryClientProvider>,
    );
    expect(screen.getByText('Некорректный ID приключения')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('shows the next adventure values when navigating between cached edit routes', async () => {
    const client = makeClient();
    client.setQueryData(['adventures', user.id, other.id], other);
    const { actor } = mount(editPath, client);
    await loadedTitle();
    await actor.click(screen.getByRole('link', { name: 'Другое приключение' }));
    await waitFor(() => expect(screen.getByLabelText('Название приключения')).toHaveValue(other.title));
    expect(screen.getByLabelText('Описание')).toHaveValue(other.description);
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled();
  });
});

describe('delete adventure', () => {
  it('cancels deletion without changing data when confirmation is declined', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { actor } = mount('/adventures');
    const card = (await screen.findByText(adventure.title)).closest('li')!;
    await actor.click(within(card).getByRole('button', { name: 'Удалить' }));
    expect(confirm).toHaveBeenCalledWith('Удалить приключение «' + adventure.title + '»?');
    expect(requests('DELETE')).toHaveLength(0);
    expect(screen.getByText(adventure.title)).toBeInTheDocument();
  });
  it('deletes only the confirmed adventure and refreshes the owned list', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    let deleted = false;
    fetchMock.mockImplementation(async (url, init) => {
      if (init?.method === 'DELETE') {
        deleted = true;
        return new Response(null, { status: 204 });
      }
      if (url === baseUrl) return Response.json(deleted ? [other] : [adventure, other]);
      throw new Error('Unexpected request: ' + String(url));
    });
    const { actor, client } = mount('/adventures');
    client.setQueryData(['adventures', 'other-user'], [other]);
    const card = (await screen.findByText(adventure.title)).closest('li')!;
    await actor.click(within(card).getByRole('button', { name: 'Удалить' }));
    await waitFor(() => expect(screen.queryByText(adventure.title)).not.toBeInTheDocument());
    expect(screen.getByText(other.title)).toBeInTheDocument();
    expect(requests('DELETE')).toHaveLength(1);
    expect(requests('DELETE')[0][0]).toBe(detailUrl);
    expect(requests('GET')).toHaveLength(2);
    expect(client.getQueryState(['adventures', 'other-user'])?.isInvalidated).toBe(false);
  });
  it('blocks duplicate deletion until the response and shows an empty list after removing the last item', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const pending = deferred<Response>();
    let deleted = false;
    fetchMock.mockImplementation(async (_url, init) => {
      if (init?.method === 'DELETE') {
        const response = await pending.promise;
        deleted = true;
        return response;
      }
      return Response.json(deleted ? [] : [adventure]);
    });
    const { actor } = mount('/adventures');
    await screen.findByText(adventure.title);
    const button = screen.getByRole('button', { name: 'Удалить' });
    await actor.click(button);
    expect(button).toBeDisabled();
    await actor.click(button);
    expect(requests('DELETE')).toHaveLength(1);
    expect(confirm).toHaveBeenCalledTimes(1);
    pending.resolve(new Response(null, { status: 204 }));
    await waitFor(() => expect(screen.queryByRole('listitem')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Создать новое приключение' })).toBeInTheDocument();
  });
  it('keeps the card on a failed delete and allows retry', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    let attempts = 0;
    fetchMock.mockImplementation(async (_url, init) => {
      if (init?.method === 'DELETE') return ++attempts === 1 ? Response.json({}, { status: 503 }) : new Response(null, { status: 204 });
      return Response.json(attempts >= 2 ? [] : [adventure]);
    });
    const { actor } = mount('/adventures');
    await screen.findByText(adventure.title);
    await actor.click(screen.getByRole('button', { name: 'Удалить' }));
    expect(await screen.findByText('Не удалось удалить приключение')).toBeInTheDocument();
    expect(screen.getByText(adventure.title)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Удалить' })).toBeEnabled();
    await actor.click(screen.getByRole('button', { name: 'Удалить' }));
    await waitFor(() => expect(screen.queryByText(adventure.title)).not.toBeInTheDocument());
    expect(requests('DELETE')).toHaveLength(2);
  });
});
