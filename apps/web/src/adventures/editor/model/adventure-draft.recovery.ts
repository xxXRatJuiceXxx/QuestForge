import { type AdventureDraft, hasDraftChanges } from '@questforge/adventure-core';
import type { LocalAdventureDraft } from '@web/adventures/editor/model/adventure-draft.storage.ts';

export type DraftRecoveryStatus = 'none' | 'recoverable' | 'conflict';

export function resolveDraftRecovery(serverDraft: AdventureDraft, localDraft: LocalAdventureDraft | null): DraftRecoveryStatus {
  if (!localDraft) return 'none';

  if (!hasDraftChanges(serverDraft, localDraft.draft)) return 'none';
  return serverDraft.draftRevision === localDraft.draft.draftRevision ? 'recoverable' : 'conflict';
}
