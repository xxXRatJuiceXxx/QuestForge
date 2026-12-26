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
