import type { Prisma } from '@api/generated/prisma/client.js';

export const publicSessionSelect = {
  id: true,
  createdAt: true,
  expiresAt: true,
  revokedAt: true,
} satisfies Prisma.SessionSelect;
