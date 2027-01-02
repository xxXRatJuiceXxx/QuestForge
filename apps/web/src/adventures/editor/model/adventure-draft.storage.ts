import { type AdventureDraft, adventureDraftSchema } from '@questforge/adventure-core';
import { z } from 'zod';

const LOCAL_DRAFT_SCHEMA_VERSION = 1;

const localAdventureDraftSchema = z.object({
  schemaVersion: z.literal(LOCAL_DRAFT_SCHEMA_VERSION),
  savedAt: z.number().int().nonnegative(),
  draft: adventureDraftSchema,
});

export type LocalAdventureDraft = z.infer<typeof localAdventureDraftSchema>;

function getDraftStorageKey(userId: string, adventureId: string): string {
  return `questforge:adventure-draft:${userId}:${adventureId}`;
}

export function saveLocalDraft(userId: string, adventureId: string, draft: AdventureDraft): boolean {
  try {
    const localDraft: LocalAdventureDraft = {
      schemaVersion: LOCAL_DRAFT_SCHEMA_VERSION,
      savedAt: Date.now(),
      draft,
    };
    localStorage.setItem(getDraftStorageKey(userId, adventureId), JSON.stringify(localDraft));
    return true;
  } catch {
    return false;
  }
}

export function getLocalDraft(userId: string, adventureId: string): LocalAdventureDraft | null {
  try {
    const storedDraft = localStorage.getItem(getDraftStorageKey(userId, adventureId));

    if (storedDraft === null) return null;

    const parsedDraft: unknown = JSON.parse(storedDraft);
    const result = localAdventureDraftSchema.safeParse(parsedDraft);

    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function removeLocalDraft(userId: string, adventureId: string): boolean {
  try {
    localStorage.removeItem(getDraftStorageKey(userId, adventureId));
    return true;
  } catch {
    return false;
  }
}
