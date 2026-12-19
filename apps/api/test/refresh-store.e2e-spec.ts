import { ConfigService } from '@nestjs/config';
import { AuthenticationRegistry, AuthenticationStorage } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import type { JwtClaims } from '@nestjs/authentication';
import { JWTAuthProvider } from '@api/authorization/jwt-auth.provider.js';
import { SessionsService } from '@api/sessions/sessions.service.js';
import type { RefreshTokenRecord } from '@nestjs/authentication';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '@api/database/prisma.service.js';
import { PrismaRefreshTokenStore } from '@api/authorization/refresh-token.store.js';

describe('PrismaRefreshTokenStore (PostgreSQL)', () => {
  let module: TestingModule | undefined;
  let prisma: PrismaService;
  let store: PrismaRefreshTokenStore;
  let userId: string;
  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [
        PrismaService,
        PrismaRefreshTokenStore,
        AuthenticationStorage,
        { provide: ConfigService, useValue: new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }) },
      ],
    }).compile();
    await module.init();
    prisma = module.get(PrismaService);
    store = module.get(PrismaRefreshTokenStore);
    expect(module.get(AuthenticationStorage).refreshTokens).toBe(store);
  });
  beforeEach(async () => {
    const [connection] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;
    if (connection?.database !== 'questforge_test') throw new Error('Refusing to clean a non-test database');
    await prisma.user.deleteMany();
    userId = (await prisma.user.create({ data: { displayName: 'Store fixture' } })).id;
  });
  afterAll(async () => {
    await module?.close();
  });

  function record(overrides: Partial<RefreshTokenRecord> = {}): RefreshTokenRecord {
    const now = new Date();
    return {
      id: randomUUID().replaceAll('-', ''),
      familyId: randomUUID(),
      userId,
      createdAt: now,
      expiresAt: new Date(now.getTime() + 60_000),
      familyExpiresAt: new Date(now.getTime() + 120_000),
      claims: { sessionId: randomUUID(), nested: { values: [1, 'a', null] } },
      ...overrides,
    };
  }
  it('returns undefined for a missing token', async () => {
    expect(await store.getRefreshToken('missing')).toBeUndefined();
  });
  it('round-trips full records and creates the requested session id', async () => {
    const input = record({ usedAt: new Date() });
    await store.saveRefreshToken(input);
    expect(await store.getRefreshToken(input.id)).toEqual(input);
    const session = await prisma.session.findUniqueOrThrow({ where: { familyId: input.familyId } });
    expect(session.id).toBe(input.claims?.sessionId);
  });
  it('omits absent optional fields rather than returning null', async () => {
    const input = record();
    delete input.claims;
    await store.saveRefreshToken(input);
    expect(await store.getRefreshToken(input.id)).toEqual(input);
  });
  it('returns expired and used records for TokenService to validate', async () => {
    const input = record({ expiresAt: new Date(0), usedAt: new Date(1) });
    await store.saveRefreshToken(input);
    expect(await store.getRefreshToken(input.id)).toEqual(input);
  });
  it('claims a token once under concurrent calls', async () => {
    const input = record();
    await store.saveRefreshToken(input);
    const usedAt = new Date();
    const results = await Promise.all(Array.from({ length: 5 }, () => store.markRefreshTokenUsed(input.id, usedAt)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await store.getRefreshToken(input.id))?.usedAt).toEqual(usedAt);
    expect(await store.markRefreshTokenUsed('missing', usedAt)).toBe(false);
  });
  it('rejects duplicate token insertion instead of replacing its record', async () => {
    const input = record();
    await store.saveRefreshToken(input);
    await expect(store.saveRefreshToken({ ...input, expiresAt: new Date(0) })).rejects.toMatchObject({ code: 'P2002' });
    expect(await store.getRefreshToken(input.id)).toEqual(input);
  });
  it('preserves revocation when a successor is saved after it', async () => {
    const input = record();
    await store.saveRefreshToken(input);
    await store.revokeRefreshTokenFamily(input.familyId);
    await store.saveRefreshToken({ ...input, id: randomUUID() });
    expect(await store.isRefreshTokenFamilyRevoked(input.familyId)).toBe(true);
    expect(await prisma.session.count({ where: { familyId: input.familyId } })).toBe(1);
  });
  it('keeps concurrent successors in one session without extending its deadline', async () => {
    const input = record();
    await store.saveRefreshToken(input);
    await Promise.all(Array.from({ length: 4 }, () => store.saveRefreshToken({ ...input, id: randomUUID() })));
    expect(await prisma.session.count({ where: { familyId: input.familyId } })).toBe(1);
    expect(await prisma.refreshToken.count({ where: { session: { familyId: input.familyId } } })).toBe(5);
    expect((await prisma.session.findUniqueOrThrow({ where: { familyId: input.familyId } })).expiresAt).toEqual(input.familyExpiresAt);
  });
  it('revokes only the selected family', async () => {
    const first = record();
    const second = record();
    await store.saveRefreshToken(first);
    await store.saveRefreshToken(second);
    await store.revokeRefreshTokenFamily(first.familyId);
    await store.revokeRefreshTokenFamily(first.familyId);
    expect(await store.isRefreshTokenFamilyRevoked(first.familyId)).toBe(true);
    expect(await store.isRefreshTokenFamilyRevoked(second.familyId)).toBe(false);
  });
  it('revokes all existing user families but not another user or future sign-ins', async () => {
    const otherUserId = (await prisma.user.create({ data: { displayName: 'Other user' } })).id;
    const first = record();
    const second = record();
    const other = record({ userId: otherUserId });
    for (const input of [first, second, other]) await store.saveRefreshToken(input);
    await store.revokeUserRefreshTokens(userId);
    const future = record();
    await store.saveRefreshToken(future);
    expect(await store.isRefreshTokenFamilyRevoked(first.familyId)).toBe(true);
    expect(await store.isRefreshTokenFamilyRevoked(second.familyId)).toBe(true);
    expect(await store.isRefreshTokenFamilyRevoked(other.familyId)).toBe(false);
    expect(await store.isRefreshTokenFamilyRevoked(future.familyId)).toBe(false);
  });

  describe('JWT provider database validation', () => {
    class InspectableProvider extends JWTAuthProvider {
      validateClaims(claims: JwtClaims) {
        return this.validate(claims);
      }
    }
    function provider() {
      return new InspectableProvider(prisma, new AuthenticationRegistry());
    }

    it('resolves only the public user fields and the session id', async () => {
      const input = record();
      await store.saveRefreshToken(input);
      const sessionId = (await prisma.session.findUniqueOrThrow({ where: { familyId: input.familyId } })).id;
      expect(await provider().validateClaims({ sub: userId, sessionId })).toEqual({ id: userId, displayName: 'Store fixture', sessionId });
    });
    it.each([{ sub: 'not-a-uuid', sessionId: randomUUID() }, { sub: randomUUID(), sessionId: 'not-a-uuid' }, { sub: randomUUID() }])(
      'refuses malformed identity claims %#',
      async (claims) => {
        expect(await provider().validateClaims(claims)).toBeNull();
      },
    );
    it('refuses a session whose owner differs from the verified subject', async () => {
      const input = record();
      await store.saveRefreshToken(input);
      expect(await provider().validateClaims({ sub: randomUUID(), sessionId: input.claims?.sessionId })).toBeNull();
    });
    it.each(['revoked', 'expired', 'deleted'])('refuses a %s session', async (state) => {
      const input = record();
      await store.saveRefreshToken(input);
      const session = await prisma.session.findUniqueOrThrow({ where: { familyId: input.familyId } });
      if (state === 'deleted') await prisma.session.delete({ where: { id: session.id } });
      else await prisma.session.update({ where: { id: session.id }, data: state === 'revoked' ? { revokedAt: new Date() } : { expiresAt: new Date(0) } });
      expect(await provider().validateClaims({ sub: userId, sessionId: session.id })).toBeNull();
    });
  });

  describe('session management service', () => {
    it('lists owned sessions and marks the current one without exposing hashes', async () => {
      const first = record();
      const second = record();
      const otherUserId = (await prisma.user.create({ data: { displayName: 'Other user' } })).id;
      await store.saveRefreshToken(first);
      await store.saveRefreshToken(second);
      await store.saveRefreshToken(record({ userId: otherUserId }));
      const session = await prisma.session.findUniqueOrThrow({ where: { familyId: first.familyId } });
      const sessions = await new SessionsService(prisma).findSessionsByUserId({ id: userId, displayName: 'Store fixture', sessionId: session.id });
      expect(sessions).toHaveLength(2);
      expect(sessions.filter((item) => item.isCurrent).map((item) => item.id)).toEqual([session.id]);
      for (const item of sessions) expect(Object.keys(item).sort()).toEqual(['id', 'createdAt', 'expiresAt', 'revokedAt', 'isCurrent'].sort());
    });
    it('does not revoke a foreign session', async () => {
      const otherUserId = (await prisma.user.create({ data: { displayName: 'Other user' } })).id;
      const input = record({ userId: otherUserId });
      await store.saveRefreshToken(input);
      const session = await prisma.session.findUniqueOrThrow({ where: { familyId: input.familyId } });
      await new SessionsService(prisma).revokeSessionsBySessionId(session.id, userId);
      expect((await prisma.session.findUniqueOrThrow({ where: { id: session.id } })).revokedAt).toBeNull();
    });
    it('revokes other owned sessions while preserving current and foreign sessions', async () => {
      const first = record();
      const second = record();
      const otherUserId = (await prisma.user.create({ data: { displayName: 'Other user' } })).id;
      const other = record({ userId: otherUserId });
      for (const input of [first, second, other]) await store.saveRefreshToken(input);
      const session = await prisma.session.findUniqueOrThrow({ where: { familyId: first.familyId } });
      await new SessionsService(prisma).revokeOtherSessions({ id: userId, displayName: 'Store fixture', sessionId: session.id });
      expect(await store.isRefreshTokenFamilyRevoked(first.familyId)).toBe(false);
      expect(await store.isRefreshTokenFamilyRevoked(second.familyId)).toBe(true);
      expect(await store.isRefreshTokenFamilyRevoked(other.familyId)).toBe(false);
    });
  });
});
