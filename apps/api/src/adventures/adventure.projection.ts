import type { Prisma } from '@api/generated/prisma/client.js';

export const publicAdventureSelect = {
  id: true,
  description: true,
  title: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.AdventureSelect;
