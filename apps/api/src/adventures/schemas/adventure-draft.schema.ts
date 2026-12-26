import { z } from 'zod';

const draftSceneSchema = z.object({
  id: z.uuid(),
  name: z.string().nonempty(),
  sceneType: z.enum(['START', 'END', 'SCENE']),
  description: z.string().nullable(),
  coordinateX: z.number(),
  coordinateY: z.number(),
});

const draftTransitionSchema = z.object({
  id: z.uuid(),
  sourceSceneId: z.uuid(),
  targetSceneId: z.uuid(),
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
