import { z } from 'zod';

import { canonicalUuidSchema } from '@questforge/adventure-core';

export const createPlaythroughSchema = z.object({
  adventureVersionId: canonicalUuidSchema,
});

export type CreatePlaythroughDto = z.infer<typeof createPlaythroughSchema>;
