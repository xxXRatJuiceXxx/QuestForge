import type { Prisma } from '@api/generated/prisma/client.js';

const basePlaythroughSelect = {
  id: true,
  adventureVersionId: true,
  status: true,
  startedAt: true,
  updatedAt: true,
  completedAt: true,
} satisfies Prisma.PlaythroughSelect;

export const publicPlaythroughSelect = {
  ...basePlaythroughSelect,
  currentSceneId: true,
  revision: true,
} satisfies Prisma.PlaythroughSelect;

export const playthroughWithSnapshotSelect = {
  ...publicPlaythroughSelect,
  adventureVersion: {
    select: {
      snapshot: true,
    },
  },
} satisfies Prisma.PlaythroughSelect;

export const playthroughListItemSelect = {
  ...basePlaythroughSelect,
  adventureVersion: {
    select: {
      title: true,
      version: true,
    },
  },
} satisfies Prisma.PlaythroughSelect;

export type PublicPlaythrough = Prisma.PlaythroughGetPayload<{
  select: typeof publicPlaythroughSelect;
}>;
