import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAdventure, deleteAdventure, getAdventureById, getAdventures, updateAdventure } from '@web/common/api/adventure/adventure.api.ts';
import { authStore } from '@web/auth/auth.store.ts';

const adventure = {
  id: '0410a212-46e7-437e-82b5-11538a1848fc',
  ownerId: '36a5de55-4d9b-444f-8aa9-5d6e304c125a',
  title: 'Кузница',
  description: 'Найти кузницу',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  authStore.setAccessToken('access-token');
});
describe('adventure HTTP contracts', () => {
  it('reads the list using one API prefix and the bearer token', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([adventure]));
    expect(await getAdventures()).toEqual([adventure]);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/adventures');
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer access-token');
  });
  it('accepts an empty list', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([]));
    expect(await getAdventures()).toEqual([]);
  });
  it('posts JSON and validates a single created object', async () => {
    fetchMock.mockResolvedValueOnce(Response.json(adventure, { status: 201 }));
    const input = { title: adventure.title, description: adventure.description };
    expect(await createAdventure(input)).toEqual(adventure);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/adventures');
    expect(options).toMatchObject({ method: 'POST', body: JSON.stringify(input) });
    expect(new Headers(options?.headers).get('Content-Type')).toBe('application/json');
  });
  it('patches a specific adventure and sends only the partial input', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ...adventure, title: 'Новое название' }));
    expect(await updateAdventure(adventure.id, { title: 'Новое название' })).toMatchObject({ title: 'Новое название' });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/adventures/' + adventure.id);
    expect(options).toMatchObject({ method: 'PATCH', body: JSON.stringify({ title: 'Новое название' }) });
    expect(new Headers(options?.headers).get('Content-Type')).toBe('application/json');
  });
  it('deletes a specific adventure without parsing the empty 204 response', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(deleteAdventure(adventure.id)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith('/api/adventures/' + adventure.id, expect.objectContaining({ method: 'DELETE' }));
  });
  it('rejects a malformed list response', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: [adventure] }));
    await expect(getAdventures()).rejects.toThrow();
  });
  it('rejects an array returned instead of a created object', async () => {
    fetchMock.mockResolvedValueOnce(Response.json([adventure], { status: 201 }));
    await expect(createAdventure({ title: adventure.title, description: adventure.description })).rejects.toThrow();
  });
  it('preserves HTTP error status for the form', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ message: 'Unavailable' }, { status: 503 }));
    await expect(createAdventure({ title: adventure.title, description: adventure.description })).rejects.toMatchObject({ status: 503 });
  });
});

describe('read adventure details', () => {
  it('reads one adventure by id and sends the access token', async () => {
    fetchMock.mockResolvedValueOnce(Response.json(adventure));
    expect(await getAdventureById(adventure.id)).toEqual(adventure);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/adventures/' + adventure.id);
    expect(options?.method).toBe('GET');
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer access-token');
  });
  it.each([403, 404, 503])('preserves HTTP %i from a detail request', async (status) => {
    fetchMock.mockResolvedValueOnce(Response.json({ message: 'Failure' }, { status }));
    await expect(getAdventureById(adventure.id)).rejects.toMatchObject({ status });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('rejects a malformed detail response instead of rendering an empty edit form', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ...adventure, id: 'invalid' }));
    await expect(getAdventureById(adventure.id)).rejects.toThrow();
  });
});
