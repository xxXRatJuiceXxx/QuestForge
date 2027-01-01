import { afterEach, describe, expect, it, vi } from 'vitest';
import { authStore } from '@web/auth/auth.store.ts';
import { saveAdventureDraft } from '@web/common/api/adventure/draft/adventure-draft.api.ts';

const adventureId = 'a0000000-0000-4000-8000-000000000001';
const draft = { draftRevision: 4, scenes: [], transitions: [] };

afterEach(() => {
  authStore.clearAccessToken();
  vi.unstubAllGlobals();
});

describe('saveAdventureDraft', () => {
  it('sends an authenticated PUT with the draft and reads the saved revision', async () => {
    const savedDraft = { ...draft, draftRevision: 5 };
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(savedDraft));
    vi.stubGlobal('fetch', fetchMock);
    authStore.setAccessToken('access-token');

    await expect(saveAdventureDraft(adventureId, draft)).resolves.toEqual(savedDraft);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/adventures/' + adventureId + '/draft');
    expect(options).toMatchObject({ method: 'PUT', body: JSON.stringify(draft) });
    const headers = new Headers(options?.headers);
    expect(headers.get('Authorization')).toBe('Bearer access-token');
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('preserves the server conflict for a stale revision', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ message: 'Draft revision conflict' }, { status: 409 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(saveAdventureDraft(adventureId, draft)).rejects.toMatchObject({ status: 409 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
