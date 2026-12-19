import type { User } from '@api/users/user.type.js';

export type AuthenticatedUser = User & {
  sessionId: string;
};
