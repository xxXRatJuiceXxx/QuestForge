import { authStore } from '@web/auth/auth.store.ts';
import { AuthApiError } from '@web/common/api/auth/auth.api.error.ts';
import { refreshTokens } from '@web/common/api/auth/auth.api.ts';

export async function apiRequest<T>(path: `/${string}`, options?: RequestInit): Promise<T | undefined> {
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
