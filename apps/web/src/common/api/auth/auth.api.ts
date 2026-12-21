import { AuthApiError } from '@web/common/api/auth/auth.api.error.ts';
import {
  type AuthTokens,
  type User,
  type SignInUserDto,
  type SignUpUserDto,
  authTokensSchema,
  userSchema,
  type AuthenticatedUser,
  authenticatedUserSchema,
} from '@web/auth/auth.types.ts';
import { authStore } from '@web/auth/auth.store.ts';

async function apiRequest<T>(path: `/${string}`, options?: RequestInit): Promise<T | undefined> {
  const url = `/api${path}`;
  const response = await fetch(url, options);
  if (response.status === 204) return undefined;
  if (!response.ok) throw new AuthApiError(response.status, response.statusText);
  return await response.json();
}

export async function authenticatedRequest<T>(path: `/${string}`, options?: RequestInit): Promise<T | undefined> {
  const token = authStore.getAccessToken();
  const headers = new Headers(options?.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  try {
    return await apiRequest<T>(path, { ...options, headers });
  } catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401) throw error;
    const currentToken = authStore.getAccessToken();
    const retryToken = currentToken && currentToken !== token ? currentToken : (await refreshTokens()).accessToken;
    headers.set('Authorization', `Bearer ${retryToken}`);
    return apiRequest<T>(path, { ...options, headers });
  }
}

export async function getMyUserInfo(): Promise<AuthenticatedUser> {
  const response = await authenticatedRequest('/auth/myUserInfo', { method: 'GET' });
  return authenticatedUserSchema.parse(response);
}

export async function signIn(request: SignInUserDto): Promise<AuthTokens | undefined> {
  const response = await apiRequest<AuthTokens>('/auth/signIn', { body: JSON.stringify(request), method: 'POST', headers: { 'Content-Type': 'application/json' } });
  const tokens = authTokensSchema.parse(response);
  authStore.setAccessToken(tokens.accessToken);
  return tokens;
}

export async function signUp(request: SignUpUserDto): Promise<User | undefined> {
  const response = await apiRequest<User>('/auth/signUp', { body: JSON.stringify(request), method: 'POST', headers: { 'Content-Type': 'application/json' } });
  return userSchema.parse(response);
}

export async function signOut() {
  await apiRequest('/auth/signOut', { method: 'POST', headers: { 'Content-Type': 'application/json' } }).then(() => authStore.clearAccessToken());
}

let refreshPromise: Promise<AuthTokens> | null = null;

export function refreshTokens(): Promise<AuthTokens> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = apiRequest<AuthTokens>('/auth/refreshToken', { method: 'POST', headers: { 'Content-Type': 'application/json' } })
    .then((response) => {
      const tokens = authTokensSchema.parse(response);
      authStore.setAccessToken(tokens.accessToken);
      return tokens;
    })
    .catch((error: unknown) => {
      if (error instanceof AuthApiError && error.status === 401) authStore.clearAccessToken();
      throw error;
    })
    .finally(() => (refreshPromise = null));
  return refreshPromise;
}

export async function restoreSession(): Promise<AuthenticatedUser | null> {
  try {
    await refreshTokens();
    return await getMyUserInfo();
  } catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401) throw error;
    authStore.clearAccessToken();
    return null;
  }
}
