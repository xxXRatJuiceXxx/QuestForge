import { z } from 'zod';

export const createUserSchema = z.object({
  displayName: z.string().min(3),
});
