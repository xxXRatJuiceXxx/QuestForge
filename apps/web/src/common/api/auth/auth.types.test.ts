import { describe, expect, it } from 'vitest';
import { userSignInSchema, userSignUpSchema } from '@web/common/api/auth/auth.types.ts';

const credentials = { email: 'player@example.test', password: 'QuestForgePassword123' };

describe('authentication input contracts', () => {
  it.each([undefined, null, 123, '', 'not-an-email'])('rejects invalid email %s', (email) => {
    expect(userSignInSchema.safeParse({ ...credentials, email }).success).toBe(false);
  });
  it.each([undefined, null, 123, '', 'a'.repeat(14), 'a'.repeat(129)])('rejects invalid password %#', (password) => {
    expect(userSignInSchema.safeParse({ ...credentials, password }).success).toBe(false);
  });
  it.each([15, 128])('accepts a password of exactly %i characters', (length) => {
    expect(userSignInSchema.safeParse({ ...credentials, password: 'a'.repeat(length) }).success).toBe(true);
  });
  it.each([undefined, null, 123, '', '  '])('rejects invalid displayName %s', (displayName) => {
    expect(userSignUpSchema.safeParse({ ...credentials, displayName }).success).toBe(false);
  });
  it('strips supplied id and extra fields from sign-up data', () => {
    expect(userSignUpSchema.parse({ ...credentials, displayName: 'Следопыт', id: 'forged', passwordHash: 'forged', ownerId: 'forged' })).toEqual({
      ...credentials,
      displayName: 'Следопыт',
    });
  });
});
