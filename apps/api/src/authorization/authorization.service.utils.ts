import { Prisma } from '@api/generated/prisma/client.js';

export function isEmailUniqueConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return false;
  }
  const adapterError = error.meta?.driverAdapterError;
  if (typeof adapterError !== 'object' || adapterError === null || !('cause' in adapterError)) {
    return false;
  }

  const cause = adapterError.cause;
  if (typeof cause !== 'object' || cause === null || !('constraint' in cause)) {
    return false;
  }
  const constraint = cause.constraint;
  return typeof constraint === 'object' && constraint !== null && 'index' in constraint && constraint.index === 'users_email_key';
}
