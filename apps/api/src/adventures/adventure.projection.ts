import type { Prisma } from '@api/generated/prisma/client.js';

export const publicAdventureSelect = {
  id: true,
  description: true,
  title: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.AdventureSelect;

export const draftSceneSelect = {
  id: true,
  name: true,
  description: true,
  sceneType: true,
  coordinateX: true,
  coordinateY: true,
} satisfies Prisma.SceneSelect;

export const draftTransitionSelect = {
  id: true,
  sourceSceneId: true,
  targetSceneId: true,
  description: true,
} satisfies Prisma.TransitionSelect;

export const adventureDraftSelect = {
  draftRevision: true,
  scenes: {
    select: draftSceneSelect,
  },
  transitions: {
    select: draftTransitionSelect,
  },
} satisfies Prisma.AdventureSelect;

export const publicAdventureVersionSelect = {
  id: true,
  adventureId: true,
  version: true,
  draftRevision: true,
  publishedAt: true,
} satisfies Prisma.AdventureVersionSelect;

export const adventurePublicationSelect = {
  ...adventureDraftSelect,
  title: true,
  description: true,
} satisfies Prisma.AdventureSelect;

export type AdventurePublicationData = Prisma.AdventureGetPayload<{
  select: typeof adventurePublicationSelect;
}>;
