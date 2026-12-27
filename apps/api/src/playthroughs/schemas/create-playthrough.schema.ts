import { z } from 'zod';
import { canonicalUuidSchema } from '@api/common/schemas/uuid.schema.js';

export const createPlaythroughSchema = z.object({
  adventureVersionId: canonicalUuidSchema,
});

export type CreatePlaythroughDto = z.infer<typeof createPlaythroughSchema>;
