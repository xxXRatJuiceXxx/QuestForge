import type { z } from 'zod';
import { adventureDraftSchema } from '@api/adventures/schemas/adventure-draft.schema.js';

export const publishAdventureSchema = adventureDraftSchema.pick({
  draftRevision: true,
});

export type PublishAdventureDto = z.infer<typeof publishAdventureSchema>;
