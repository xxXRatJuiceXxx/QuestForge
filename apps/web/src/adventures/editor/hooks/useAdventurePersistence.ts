import { type AdventureDraft, hasDraftChanges } from '@questforge/adventure-core';
import type { AdventureGraph } from '@web/adventures/editor/model/history/adventure-history.types.ts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { graphToDraft } from '@web/adventures/editor/model/adventure-editor.mapper.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { saveAdventureDraft } from '@web/common/api/adventure/draft/adventure-draft.api.ts';
import { AuthApiError } from '@web/common/api/auth/auth.api.error.ts';

const AUTOSAVE_DELAY_MS = 2000;

interface AdventurePersistenceOptions {
  adventureId: string;
  initialDraft: AdventureDraft;
  graph: AdventureGraph;
  userId: string;
  enabled: boolean;
}

interface AdventurePersistenceResult {
  save: () => Promise<void>;
  resetPersistence: (draft: AdventureDraft) => void;
  currentDraft: AdventureDraft;
  isDirty: boolean;
  isSaving: boolean;
  isError: boolean;
  error: Error | null;
  isConflict: boolean;
}

export function useAdventurePersistence({ initialDraft, graph, adventureId, userId, enabled }: AdventurePersistenceOptions): AdventurePersistenceResult {
  const [savedDraft, setSavedDraft] = useState(initialDraft);
  const savingPromise = useRef<Promise<void> | null>(null);
  const { nodes, edges } = graph;
  const queryClient = useQueryClient();

  const currentDraft = useMemo(() => graphToDraft({ nodes, edges }, savedDraft.draftRevision), [nodes, edges, savedDraft.draftRevision]);
  const isDirty = useMemo(() => hasDraftChanges(savedDraft, currentDraft), [savedDraft, currentDraft]);

  const { mutateAsync, error, isError, isPending, reset } = useMutation({
    mutationFn: (draft: AdventureDraft) => saveAdventureDraft(adventureId, draft),
    onSuccess: (response) => {
      setSavedDraft(response);
      queryClient.setQueryData(['adventures', userId, adventureId, 'draft'], response);
    },
  });

  const isConflict = error instanceof AuthApiError && error.status === 409;
  const save = useCallback((): Promise<void> => {
    if (!enabled || isConflict) return Promise.resolve();
    if (savingPromise.current) return savingPromise.current;
    if (!isDirty) return Promise.resolve();
    savingPromise.current = mutateAsync(currentDraft)
      .then(() => undefined)
      .finally(() => {
        savingPromise.current = null;
      });
    return savingPromise.current;
  }, [enabled, isConflict, isDirty, mutateAsync, currentDraft]);

  const resetPersistence = useCallback(
    (draft: AdventureDraft) => {
      setSavedDraft(draft);
      reset();
    },
    [reset],
  );

  useEffect(() => {
    if (!enabled || !isDirty || isPending || isError) return;
    const timeout = setTimeout(() => {
      save().catch(() => {
        // Ошибка отображается через состояние мутации.
      });
    }, AUTOSAVE_DELAY_MS);

    return () => clearTimeout(timeout);
  }, [enabled, isDirty, isError, isPending, save]);

  return {
    currentDraft,
    error,
    isDirty,
    isError,
    isSaving: isPending,
    save,
    isConflict,
    resetPersistence,
  };
}
