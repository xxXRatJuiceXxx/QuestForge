import { z } from 'zod';

export const adventureSchema = z.object({
  title: z.string().trim().nonempty(),
  description: z.string().trim().nonempty(),
});

export const createAdventureSchema = adventureSchema;

export const updateAdventureSchema = adventureSchema.partial().refine(({ description, title }) => description !== undefined || title !== undefined, {
  error: 'At least one field must be provided',
});

export type CreateAdventureDto = z.infer<typeof createAdventureSchema>;

export type UpdateAdventureDto = z.infer<typeof updateAdventureSchema>;
