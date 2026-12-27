import { z } from 'zod';
import { canonicalUuidSchema } from '@api/common/schemas/uuid.schema.js';

export const advancePlaythroughSchema = z.object({
  transitionId: canonicalUuidSchema,
  revision: z.number().int().nonnegative(),
});

export type AdvancePlaythroughDto = z.infer<typeof advancePlaythroughSchema>;
