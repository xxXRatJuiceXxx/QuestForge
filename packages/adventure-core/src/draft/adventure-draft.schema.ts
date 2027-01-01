import { z } from 'zod';

export const canonicalUuidSchema = z.uuid().transform((id) => id.toLowerCase());

export const sceneTypeSchema = z.enum(['START', 'SCENE', 'END']);

export const draftSceneSchema = z.object({
  id: canonicalUuidSchema,
  name: z.string().nonempty(),
  sceneType: sceneTypeSchema,
  description: z.string().nullable(),
  coordinateX: z.number(),
  coordinateY: z.number(),
});

export const draftTransitionSchema = z.object({
  id: canonicalUuidSchema,
  sourceSceneId: canonicalUuidSchema,
  targetSceneId: canonicalUuidSchema,
  description: z.string().nullable(),
});

export const adventureDraftSchema = z.object({
  draftRevision: z.number().int().nonnegative(),
  scenes: draftSceneSchema.array(),
  transitions: draftTransitionSchema.array(),
});

export type DraftScene = z.infer<typeof draftSceneSchema>;
export type DraftTransition = z.infer<typeof draftTransitionSchema>;
export type AdventureDraft = z.infer<typeof adventureDraftSchema>;
