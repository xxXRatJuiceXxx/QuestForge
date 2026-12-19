import { describe, it, expect } from 'vitest';
import { PasswordHasher } from '@nestjs/authentication';

describe('PasswordHasher', () => {
  const hasher = new PasswordHasher();

  it('Test hash a password not equal password', async () => {
    const password = 'QuestForgePassword123';
    const hash = await hasher.hash(password);
    expect(hash).not.toBe(password);
  });

  it('Test two hash a passwords not equal both', async () => {
    const firstPassword = 'QuestForgePassword123';
    const secondPassword = 'QuestForgePassword123';
    const firstHashPassword = await hasher.hash(firstPassword);
    const secondHashPassword = await hasher.hash(secondPassword);
    expect(firstHashPassword).not.toEqual(secondHashPassword);
  });

  it('Test password hash a passwords verify when hash our', async () => {
    const password = 'QuestForgePassword123';
    const hashPassword = await hasher.hash(password);
    const verify = await hasher.verify(password, hashPassword);
    expect(verify).toBe(true);
  });

  it('Test password hash a passwords not verify when hash not our', async () => {
    const password = 'QuestForgePassword123';
    const hashPassword = await hasher.hash(password);
    const verify = await hasher.verify('321231231', hashPassword);
    expect(verify).toBe(false);
  });
});
