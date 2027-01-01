import type { z } from 'zod';
import { adventureDraftSchema } from '@questforge/adventure-core';

export const publishAdventureSchema = adventureDraftSchema.pick({
  draftRevision: true,
});

export type PublishAdventureDto = z.infer<typeof publishAdventureSchema>;
