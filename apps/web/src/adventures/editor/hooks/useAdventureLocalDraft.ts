import { type AdventureDraft, hasDraftChanges } from '@questforge/adventure-core';
import { useEffect, useRef, useState } from 'react';
import { getLocalDraft, removeLocalDraft, saveLocalDraft } from '@web/adventures/editor/model/adventure-draft.storage.ts';

const LOCAL_AUTOSAVE_DELAY_MS = 500;

interface AdventureLocalDraftOptions {
  userId: string;
  adventureId: string;
  currentDraft: AdventureDraft;
  isDirty: boolean;
  enabled: boolean;
}

export function useAdventureLocalDraft({ userId, adventureId, currentDraft, isDirty, enabled }: AdventureLocalDraftOptions) {
  const [isLocalSaveError, setIsLocalSaveError] = useState(false);
  const lastWrittenDraft = useRef<AdventureDraft | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (!isDirty) {
      const lastWritten = lastWrittenDraft.current;
      lastWrittenDraft.current = null;
      const local = getLocalDraft(userId, adventureId);
      if (!local) return;
      const matchesLastWrite = lastWritten?.draftRevision === local.draft.draftRevision && !hasDraftChanges(lastWritten, local.draft);
      if (matchesLastWrite || !hasDraftChanges(currentDraft, local.draft)) {
        removeLocalDraft(userId, adventureId);
      }
      return;
    }

    const timer = setTimeout(() => {
      const success = saveLocalDraft(userId, adventureId, currentDraft);
      if (success) lastWrittenDraft.current = currentDraft;
      setIsLocalSaveError(!success);
    }, LOCAL_AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [adventureId, currentDraft, enabled, isDirty, userId]);
  return { isLocalSaveError: enabled && isDirty && isLocalSaveError };
}
