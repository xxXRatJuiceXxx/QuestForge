import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMyUserInfo, refreshTokens, restoreSession, signIn, signOut, signUp } from '@web/common/api/auth/auth.api.ts';
import { AuthApiError } from '@web/common/api/auth/auth.api.error.ts';
import { authStore } from '@web/auth/auth.store.ts';
import { deferred } from '@web/test/deferred.ts';
import { authenticatedRequest } from '@web/common/api/common/api.ts';

const tokens = { accessToken: 'new-access-token', expiresIn: 900 };
const user = { id: '36a5de55-4d9b-444f-8aa9-5d6e304c125a', displayName: 'Следопыт' };
const authenticatedUser = { ...user, sessionId: '4a42c8a9-9bd1-4f20-9568-60ed06213c29' };
const credentials = { email: 'player@example.test', password: 'QuestForgePassword123' };
const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) => Response.json(body, { status });
const unauthorized = () => json({ message: 'Unauthorized' }, 401);

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  authStore.clearAccessToken();
});

describe('authentication HTTP API', () => {
  it('signs in with JSON credentials and keeps only the access token in memory', async () => {
    fetchMock.mockResolvedValueOnce(json(tokens, 201));
    expect(await signIn(credentials)).toEqual(tokens);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/signIn',
      expect.objectContaining({ method: 'POST', body: JSON.stringify(credentials), headers: { 'Content-Type': 'application/json' } }),
    );
    expect(authStore.getAccessToken()).toBe(tokens.accessToken);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
  it('registers a user without authenticating it', async () => {
    fetchMock.mockResolvedValueOnce(json(user, 201));
    expect(await signUp({ ...credentials, displayName: user.displayName })).toEqual(user);
    expect(authStore.getAccessToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/signUp', expect.objectContaining({ method: 'POST' }));
  });
  it('exposes HTTP status and does not refresh invalid sign-in credentials', async () => {
    fetchMock.mockResolvedValueOnce(unauthorized());
    await expect(signIn(credentials)).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(authStore.getAccessToken()).toBeNull();
  });
  it('rejects malformed token responses before saving a token', async () => {
    fetchMock.mockResolvedValueOnce(json({ accessToken: '', expiresIn: -1 }, 201));
    await expect(signIn(credentials)).rejects.toThrow();
    expect(authStore.getAccessToken()).toBeNull();
  });
  it('reads the authenticated user and preserves custom headers', async () => {
    authStore.setAccessToken('existing');
    fetchMock.mockResolvedValueOnce(json(authenticatedUser));
    expect(await getMyUserInfo()).toEqual(authenticatedUser);
    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.get('Authorization')).toBe('Bearer existing');
    fetchMock.mockResolvedValueOnce(json([]));
    await authenticatedRequest('/adventures', { headers: { 'X-Request-Id': 'example' } });
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get('X-Request-Id')).toBe('example');
  });
  it('handles a protected 204 response without parsing JSON', async () => {
    authStore.setAccessToken('existing');
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(authenticatedRequest('/adventures/example', { method: 'DELETE' })).resolves.toBeUndefined();
  });
  it('signs out on 204 and clears the access token', async () => {
    authStore.setAccessToken('existing');
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(signOut()).resolves.toBeUndefined();
    expect(authStore.getAccessToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/signOut', expect.objectContaining({ method: 'POST' }));
  });
  it('restores a session through refresh and myUserInfo', async () => {
    fetchMock.mockResolvedValueOnce(json(tokens, 201)).mockResolvedValueOnce(json(authenticatedUser));
    expect(await restoreSession()).toEqual(authenticatedUser);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/auth/refreshToken', '/api/auth/myUserInfo']);
  });
  it('restores a guest and clears a stale access token on refresh 401', async () => {
    authStore.setAccessToken('stale');
    fetchMock.mockResolvedValueOnce(unauthorized());
    expect(await restoreSession()).toBeNull();
    expect(authStore.getAccessToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('does not present a server outage as a guest session', async () => {
    fetchMock.mockResolvedValueOnce(json({ message: 'Unavailable' }, 503));
    await expect(restoreSession()).rejects.toMatchObject({ status: 503 });
  });
  it('shares an in-flight refresh between callers', async () => {
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    const first = refreshTokens();
    const second = refreshTokens();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    pending.resolve(json(tokens, 201));
    expect(await Promise.all([first, second])).toEqual([tokens, tokens]);
  });
  it('shares one refresh between simultaneous protected requests returning 401', async () => {
    authStore.setAccessToken('expired');
    const pending = deferred<Response>();
    let attempts = 0;
    fetchMock.mockImplementation(async (url) => {
      if (url === '/api/auth/refreshToken') return pending.promise;
      attempts += 1;
      return attempts <= 2 ? unauthorized() : json(['adventure']);
    });
    const first = authenticatedRequest('/adventures');
    const second = authenticatedRequest('/adventures');
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    pending.resolve(json(tokens, 201));
    expect(await Promise.all([first, second])).toEqual([['adventure'], ['adventure']]);
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refreshToken')).toHaveLength(1);
  });
  it('releases the refresh lock after a failure so a later attempt can succeed', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network unavailable')).mockResolvedValueOnce(json(tokens, 201));
    await expect(refreshTokens()).rejects.toThrow('Network unavailable');
    expect(await refreshTokens()).toEqual(tokens);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('refreshes a protected 401 and retries once with the same body and new token', async () => {
    authStore.setAccessToken('expired');
    fetchMock
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(json(tokens, 201))
      .mockResolvedValueOnce(json({ saved: true }));
    expect(await authenticatedRequest('/adventures/example', { method: 'PATCH', body: '{"title":"updated"}' })).toEqual({ saved: true });
    const [url, options] = fetchMock.mock.calls[2];
    expect(url).toBe('/api/adventures/example');
    expect(options).toMatchObject({ method: 'PATCH', body: '{"title":"updated"}' });
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer new-access-token');
  });
  it('does not enter an infinite refresh loop if the retry is also unauthorized', async () => {
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(json(tokens, 201)).mockResolvedValueOnce(unauthorized());
    await expect(authenticatedRequest('/adventures')).rejects.toBeInstanceOf(AuthApiError);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it.each([400, 403, 404, 500])('does not refresh HTTP %s', async (status) => {
    fetchMock.mockResolvedValueOnce(json({}, status));
    await expect(authenticatedRequest('/adventures')).rejects.toMatchObject({ status });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('does not retry network errors', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network unavailable'));
    await expect(authenticatedRequest('/adventures')).rejects.toThrow('Network unavailable');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('clears an invalid access token when refresh is rejected during a protected request', async () => {
    authStore.setAccessToken('revoked');
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(unauthorized());
    await expect(authenticatedRequest('/adventures')).rejects.toMatchObject({ status: 401 });
    expect(authStore.getAccessToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('reuses the new token when an older request reports 401 after another refresh completed', async () => {
    authStore.setAccessToken('expired');
    const lateResponse = deferred<Response>();
    fetchMock
      .mockReturnValueOnce(lateResponse.promise)
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(json(tokens, 201))
      .mockResolvedValueOnce(json(['second']));
    const first = authenticatedRequest('/adventures/first');
    expect(await authenticatedRequest('/adventures/second')).toEqual(['second']);
    fetchMock.mockResolvedValueOnce(json(['first']));
    lateResponse.resolve(unauthorized());
    expect(await first).toEqual(['first']);
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refreshToken')).toHaveLength(1);
    expect(new Headers(fetchMock.mock.calls.at(-1)?.[1]?.headers).get('Authorization')).toBe('Bearer new-access-token');
  });
});
