import type { Prisma } from '@api/generated/prisma/client.js';

export const publicUserSelect = {
  id: true,
  displayName: true,
} satisfies Prisma.UserSelect;

export const authUserSelect = {
  id: true,
  passwordHash: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{
  select: typeof publicUserSelect;
}>;
