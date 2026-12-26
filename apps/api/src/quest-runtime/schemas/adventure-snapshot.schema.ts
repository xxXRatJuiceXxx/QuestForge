import { z } from 'zod';
import { canonicalUuidSchema } from '@api/common/schemas/uuid.schema.js';

export const baseSceneSchema = z.object({
  id: canonicalUuidSchema,
  name: z.string().trim().nonempty(),
});

export const sceneSchema = z.discriminatedUnion('sceneType', [
  baseSceneSchema.extend({
    sceneType: z.literal('START'),
    description: z.string().trim().nonempty().nullable(),
  }),
  baseSceneSchema.extend({
    sceneType: z.literal('SCENE'),
    description: z.string().trim().nonempty(),
  }),
  baseSceneSchema.extend({
    sceneType: z.literal('END'),
    description: z.string().trim().nonempty().nullable(),
  }),
]);

export const transitionSchema = z.object({
  id: canonicalUuidSchema,
  sourceSceneId: canonicalUuidSchema,
  targetSceneId: canonicalUuidSchema,
  description: z.string().trim().nonempty().nullable(),
});

export const adventureSnapshotSchema = z.object({
  schemaVersion: z.literal(1),
  title: z.string().trim().nonempty(),
  description: z.string().trim().nonempty(),
  scenes: sceneSchema.array(),
  transitions: transitionSchema.array(),
});

export type Scene = z.infer<typeof sceneSchema>;
export type Transition = z.infer<typeof transitionSchema>;
export type AdventureSnapshot = z.infer<typeof adventureSnapshotSchema>;
