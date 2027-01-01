import { z } from 'zod';

import { canonicalUuidSchema } from '@questforge/adventure-core';

export const advancePlaythroughSchema = z.object({
  transitionId: canonicalUuidSchema,
  revision: z.number().int().nonnegative(),
});

export type AdvancePlaythroughDto = z.infer<typeof advancePlaythroughSchema>;
