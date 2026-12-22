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
  await actor.type(screen.getByLabelText('Email'), 'player@example.test');
  await actor.type(screen.getByLabelText('Password'), password);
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
    expect(await screen.findByLabelText('Email')).toBeInTheDocument();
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
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
  });
  it('shows a session error instead of treating a server outage as logout', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 503));
    mount();
    expect(await screen.findByText('Не удалось проверить сессию')).toBeInTheDocument();
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
  });
  it('redirects an unknown guest URL to sign-in and links both forms', async () => {
    fetchMock.mockResolvedValueOnce(guest());
    const { actor } = mount('/unknown');
    await screen.findByLabelText('Email');
    await actor.click(screen.getByRole('link', { name: 'Регистрация' }));
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    await actor.click(screen.getByRole('link', { name: 'Авторизация' }));
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  });
  it('registers and returns to sign-in without silently authenticating', async () => {
    fetchMock.mockResolvedValueOnce(guest()).mockResolvedValueOnce(json({ id: user.id, displayName: user.displayName }, 201));
    const { actor } = mount('/signUp');
    await screen.findByLabelText('Name');
    await actor.type(screen.getByLabelText('Name'), user.displayName);
    await fillCredentials(actor);
    await actor.click(screen.getByRole('button', { name: 'Отправить' }));
    await waitFor(() => expect(screen.queryByLabelText('Name')).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'Регистрация' })).toBeInTheDocument();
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
    await screen.findByLabelText('Email');
    queryClient.setQueryData(['adventures', 'previous-user'], ['private data']);
    await fillCredentials(actor);
    await actor.click(screen.getByRole('button', { name: 'Отправить' }));
    expect(await screen.findByText(user.displayName)).toBeInTheDocument();
    expect(queryClient.getQueryData(['adventures', 'previous-user'])).toBeUndefined();
    queryClient.setQueryData(['adventures', user.id], ['private data']);
    await actor.click(screen.getByRole('button', { name: 'Выйти' }));
    await screen.findByLabelText('Email');
    expect(authStore.getAccessToken()).toBeNull();
    expect(queryClient.getQueryData(['adventures', user.id])).toBeUndefined();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/auth/refreshToken', '/api/auth/signIn', '/api/auth/myUserInfo', '/api/auth/signOut']);
  });
  it('keeps the form open and shows invalid credentials on sign-in 401', async () => {
    fetchMock.mockResolvedValueOnce(guest()).mockResolvedValueOnce(guest());
    const { actor } = mount('/signIn');
    await screen.findByLabelText('Email');
    await fillCredentials(actor);
    await actor.click(screen.getByRole('button', { name: 'Отправить' }));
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
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const { actor } = mount('/myProfile');
    await actor.click(await screen.findByRole('button', { name: 'Выйти' }));
    expect(await screen.findByText('Не удалось проверить сессию')).toBeInTheDocument();
  });
});
