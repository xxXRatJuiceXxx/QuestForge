import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '@web/App.tsx';
import { authStore } from '@web/auth/auth.store.ts';
import { deferred } from '@web/test/deferred.ts';

const user = { id: '36a5de55-4d9b-444f-8aa9-5d6e304c125a', displayName: 'Следопыт', sessionId: '4a42c8a9-9bd1-4f20-9568-60ed06213c29' };
const tokens = { accessToken: 'access-token', expiresIn: 900 };
const password = 'QuestForgePassword123';
const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) => Response.json(body, { status });
const guest = () => json({ message: 'Unauthorized' }, 401);

function mount(path = '/') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
  return { queryClient, actor: userEvent.setup() };
}
async function fillCredentials(actor: ReturnType<typeof userEvent.setup>) {
  await actor.type(screen.getByLabelText('Электронная почта'), 'player@example.test');
  await actor.type(screen.getByLabelText('Пароль'), password);
}
beforeEach(() => {
  authStore.clearAccessToken();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('authentication and routing integration', () => {
  it('shows loading and restores a guest without displaying protected content', async () => {
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    mount('/myProfile');
    expect(screen.getByText('Проверяем сессию...')).toBeInTheDocument();
    expect(screen.queryByText(user.displayName)).not.toBeInTheDocument();
    pending.resolve(guest());
    expect(await screen.findByLabelText('Электронная почта')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Выйти' })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('restores a signed-in user and shares refresh across StrictMode effects', async () => {
    fetchMock.mockImplementation(async (url) => {
      if (url === '/api/auth/refreshToken') return json(tokens, 201);
      if (url === '/api/auth/myUserInfo') return json(user);
      throw new Error('Unexpected request: ' + String(url));
    });
    mount('/signIn');
    expect(await screen.findByText(user.displayName)).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refreshToken')).toHaveLength(1);
    expect(screen.queryByLabelText('Пароль')).not.toBeInTheDocument();
  });
  it('shows a session error instead of treating a server outage as logout', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 503));
    mount();
    expect(await screen.findByText('Не удалось проверить сессию')).toBeInTheDocument();
    expect(screen.queryByLabelText('Пароль')).not.toBeInTheDocument();
  });
  it('redirects an unknown guest URL to sign-in and links both forms', async () => {
    fetchMock.mockResolvedValueOnce(guest());
    const { actor } = mount('/unknown');
    await screen.findByLabelText('Электронная почта');
    await actor.click(screen.getByRole('link', { name: 'Зарегистрироваться' }));
    expect(screen.getByLabelText('Имя')).toBeInTheDocument();
    await actor.click(screen.getByRole('link', { name: 'Войти' }));
    expect(screen.queryByLabelText('Имя')).not.toBeInTheDocument();
  });
  it('registers and returns to sign-in without silently authenticating', async () => {
    fetchMock.mockResolvedValueOnce(guest()).mockResolvedValueOnce(json({ id: user.id, displayName: user.displayName }, 201));
    const { actor } = mount('/signUp');
    await screen.findByLabelText('Имя');
    await actor.type(screen.getByLabelText('Имя'), user.displayName);
    await fillCredentials(actor);
    await actor.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
    await waitFor(() => expect(screen.queryByLabelText('Имя')).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'Зарегистрироваться' })).toBeInTheDocument();
    expect(authStore.getAccessToken()).toBeNull();
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/signUp');
  });
  it('signs in, shows the profile, signs out and removes cached private data', async () => {
    fetchMock
      .mockResolvedValueOnce(guest())
      .mockResolvedValueOnce(json(tokens, 201))
      .mockResolvedValueOnce(json(user))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const { actor, queryClient } = mount('/signIn');
    await screen.findByLabelText('Электронная почта');
    queryClient.setQueryData(['adventures', 'previous-user'], ['private data']);
    await fillCredentials(actor);
    await actor.click(screen.getByRole('button', { name: 'Войти' }));
    expect(await screen.findByText(user.displayName)).toBeInTheDocument();
    expect(queryClient.getQueryData(['adventures', 'previous-user'])).toBeUndefined();
    queryClient.setQueryData(['adventures', user.id], ['private data']);
    await actor.click(screen.getByRole('button', { name: 'Выйти' }));
    await screen.findByLabelText('Электронная почта');
    expect(authStore.getAccessToken()).toBeNull();
    expect(queryClient.getQueryData(['adventures', user.id])).toBeUndefined();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/auth/refreshToken', '/api/auth/signIn', '/api/auth/myUserInfo', '/api/auth/signOut']);
  });
  it('keeps the form open and shows invalid credentials on sign-in 401', async () => {
    fetchMock.mockResolvedValueOnce(guest()).mockResolvedValueOnce(guest());
    const { actor } = mount('/signIn');
    await screen.findByLabelText('Электронная почта');
    await fillCredentials(actor);
    await actor.click(screen.getByRole('button', { name: 'Войти' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Неверный email или пароль');
    expect(screen.queryByRole('button', { name: 'Выйти' })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('shows a failed logout instead of pretending the server session was revoked', async () => {
    fetchMock.mockImplementation(async (url) => {
      if (url === '/api/auth/refreshToken') return json(tokens, 201);
      if (url === '/api/auth/myUserInfo') return json(user);
      if (url === '/api/auth/signOut') return json({}, 503);
      throw new Error('Unexpected request: ' + String(url));
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { actor } = mount('/myProfile');
    await actor.click(await screen.findByRole('button', { name: 'Выйти' }));
    expect(await screen.findByText('Не удалось проверить сессию')).toBeInTheDocument();
  });

  it('reveals and hides the password without submitting or clearing it', async () => {
    fetchMock.mockResolvedValueOnce(guest());
    const { actor } = mount();
    const input = await screen.findByLabelText('Пароль');
    await actor.type(input, password);
    await actor.click(screen.getByRole('button', { name: 'Показать пароль' }));
    expect(input).toHaveAttribute('type', 'text');
    await actor.click(screen.getByRole('button', { name: 'Скрыть пароль' }));
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveValue(password);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('cycles the atlas without resetting credentials', async () => {
    fetchMock.mockResolvedValueOnce(guest());
    const { actor } = mount();
    const input = await screen.findByLabelText('Электронная почта');
    await actor.type(input, 'player@example.test');
    await actor.click(screen.getByRole('button', { name: 'Предыдущая иллюстрация' }));
    expect(screen.getByText('Маяк на краю мира')).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Следующая иллюстрация' }));
    expect(screen.getByText('Янтарная цитадель')).toBeInTheDocument();
    expect(input).toHaveValue('player@example.test');
  });

  it('navigates from profile to the empty collection and cancels creation without saving', async () => {
    fetchMock.mockImplementation(async (url) => {
      if (url === '/api/auth/refreshToken') return json(tokens, 201);
      if (url === '/api/auth/myUserInfo') return json(user);
      if (url === '/api/adventures') return json([]);
      throw new Error('Unexpected request');
    });
    const { actor } = mount('/myProfile');
    await actor.click(await screen.findByRole('link', { name: 'Приключения' }));
    expect(await screen.findByText('Пока нет приключений')).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Создать новое приключение' }));
    await actor.type(screen.getByLabelText('Название приключения'), 'Туман');
    await actor.click(screen.getByRole('button', { name: 'Отмена' }));
    expect(await screen.findByText('Пока нет приключений')).toBeInTheDocument();
    const requests = fetchMock.mock.calls.filter(([url]) => url === '/api/adventures');
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every(([, options]) => options?.method === 'GET')).toBe(true);
  });
});
