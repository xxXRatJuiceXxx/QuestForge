import type { AdventureDraft } from '@questforge/adventure-core';
import { useCallback, useMemo, useState } from 'react';
import { getLocalDraft, type LocalAdventureDraft } from '@web/adventures/editor/model/adventure-draft.storage.ts';
import { type DraftRecoveryStatus, resolveDraftRecovery } from '@web/adventures/editor/model/adventure-draft.recovery.ts';

interface AdventureDraftRecoveryOptions {
  userId: string;
  adventureId: string;
  serverDraft: AdventureDraft;
  enabled?: boolean;
}

interface AdventureDraftRecoveryResult {
  status: DraftRecoveryStatus;
  localDraft: LocalAdventureDraft | null;
  dismissRecovery: () => void;
}

export function useAdventureDraftRecovery({ userId, adventureId, serverDraft, enabled = true }: AdventureDraftRecoveryOptions): AdventureDraftRecoveryResult {
  const [localDraft, setLocalDraft] = useState(() => (enabled ? getLocalDraft(userId, adventureId) : null));
  const status = useMemo(() => resolveDraftRecovery(serverDraft, localDraft), [localDraft, serverDraft]);
  const dismissRecovery = useCallback(() => {
    setLocalDraft(null);
  }, []);

  return {
    status,
    localDraft,
    dismissRecovery,
  };
}
