import type { AdventureDraft } from '@questforge/adventure-core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAdventureLocalDraft } from '@web/adventures/editor/hooks/useAdventureLocalDraft.ts';
import { useAdventurePersistence } from '@web/adventures/editor/hooks/useAdventurePersistence.ts';
import { getLocalDraft, saveLocalDraft } from '@web/adventures/editor/model/adventure-draft.storage.ts';
import { createAdventureGraph } from '@web/adventures/editor/model/adventure.factory.ts';

const adventureId = 'c0000000-0000-4000-8000-000000000001';
const userId = 'c0000000-0000-4000-8000-000000000002';
const initialDraft: AdventureDraft = {
  draftRevision: 4,
  scenes: [
    {
      id: 'a0000000-0000-4000-8000-000000000001',
      name: 'Start',
      sceneType: 'START',
      description: null,
      coordinateX: 0,
      coordinateY: 0,
    },
  ],
  transitions: [],
};
const changedDraft = { ...initialDraft, scenes: [{ ...initialDraft.scenes[0], name: 'Edited start' }] };
const graph = createAdventureGraph(changedDraft);

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

async function advanceTime(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

describe('useAdventurePersistence', () => {
  it('blocks manual saves and cancels scheduled autosaves when disabled', async () => {
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
    function Wrapper({ children }: PropsWithChildren) {
      return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    }
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ ...changedDraft, draftRevision: 5 }));
    vi.stubGlobal('fetch', fetchMock);
    const { result, rerender } = renderHook(({ enabled }) => useAdventurePersistence({ adventureId, userId, initialDraft, graph, enabled }), {
      initialProps: { enabled: false },
      wrapper: Wrapper,
    });

    expect(result.current.isDirty).toBe(true);
    await act(() => result.current.save());
    await advanceTime(2500);
    expect(fetchMock).not.toHaveBeenCalled();

    rerender({ enabled: true });
    await advanceTime(1000);
    rerender({ enabled: false });
    await advanceTime(2500);
    expect(fetchMock).not.toHaveBeenCalled();

    rerender({ enabled: true });
    await advanceTime(2000);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

describe('useAdventureLocalDraft', () => {
  it('leaves the existing backup untouched and cancels scheduled writes when disabled', async () => {
    saveLocalDraft(userId, adventureId, initialDraft);
    const originalBackup = getLocalDraft(userId, adventureId);
    const { rerender } = renderHook(({ enabled }) => useAdventureLocalDraft({ userId, adventureId, currentDraft: changedDraft, isDirty: true, enabled }), {
      initialProps: { enabled: false },
    });

    await advanceTime(1000);
    expect(getLocalDraft(userId, adventureId)).toEqual(originalBackup);
    rerender({ enabled: true });
    await advanceTime(200);
    rerender({ enabled: false });
    await advanceTime(1000);
    expect(getLocalDraft(userId, adventureId)).toEqual(originalBackup);

    rerender({ enabled: true });
    await advanceTime(500);
    expect(getLocalDraft(userId, adventureId)?.draft).toEqual(changedDraft);
  });

  it('clears its own backup when the user undoes all changes', async () => {
    const { rerender } = renderHook(
      ({ isDirty }) => useAdventureLocalDraft({ userId, adventureId, currentDraft: isDirty ? changedDraft : initialDraft, isDirty, enabled: true }),
      { initialProps: { isDirty: true } },
    );
    await advanceTime(500);
    expect(getLocalDraft(userId, adventureId)?.draft).toEqual(changedDraft);
    rerender({ isDirty: false });
    expect(getLocalDraft(userId, adventureId)).toBeNull();
  });

  it('preserves a different backup written by another tab when the graph becomes clean', async () => {
    const { rerender } = renderHook(
      ({ isDirty }) => useAdventureLocalDraft({ userId, adventureId, currentDraft: isDirty ? changedDraft : initialDraft, isDirty, enabled: true }),
      { initialProps: { isDirty: true } },
    );
    await advanceTime(500);
    const otherDraft = { ...initialDraft, scenes: [{ ...initialDraft.scenes[0], name: 'Other tab' }] };
    saveLocalDraft(userId, adventureId, otherDraft);
    rerender({ isDirty: false });
    expect(getLocalDraft(userId, adventureId)?.draft).toEqual(otherDraft);
  });
});
