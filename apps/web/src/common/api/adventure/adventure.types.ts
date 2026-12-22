import { z } from 'zod';

export const adventureSchema = z.object({
  title: z.string().trim().nonempty('Введи название приключения'),
  description: z.string().trim().nonempty('Добавь описание приключения'),
});

export const adventureResponseSchema = adventureSchema.extend({
  id: z.uuid(),
  ownerId: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const adventuresResponseSchema = adventureResponseSchema.array();

export type Adventure = z.infer<typeof adventureResponseSchema>;

export const createAdventureSchema = adventureSchema;

export const updateAdventureSchema = adventureSchema.partial().refine(({ description, title }) => description !== undefined || title !== undefined, {
  error: 'At least one field must be provided',
});

export type CreateAdventureDto = z.infer<typeof createAdventureSchema>;

export type UpdateAdventureDto = z.infer<typeof updateAdventureSchema>;
