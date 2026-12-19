import type { INestApplication } from '@nestjs/common';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtSigner, PasswordHasher, AuthenticationStorage } from '@nestjs/authentication';
import { createHash, randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '@api/app.module.js';
import { PrismaService } from '@api/database/prisma.service.js';
import { PrismaRefreshTokenStore } from '@api/authorization/refresh-token.store.js';

type Tokens = { accessToken: string; expiresIn: number };
type Login = Tokens & { cookie: string; refreshToken: string; sessionId: string };
const origin = process.env.WEB_ORIGIN!;
const password = 'QuestForgePassword123';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('JWT and sessions (e2e)', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService;
  let passwordHash: string;
  let user: { id: string; displayName: string; email: string | null };

  async function start() {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new StandardSchemaValidationPipe({ transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  }
  function http() {
    if (!app) throw new Error('Application did not start');
    return request(app.getHttpServer());
  }
  function cookies(response: request.Response): string[] {
    const value: unknown = response.headers['set-cookie'];
    if (typeof value === 'string') return [value];
    if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value;
    return [];
  }
  function extract(response: request.Response): { cookie: string; refreshToken: string } {
    const line = cookies(response).find((item) => item.startsWith('refresh_token='));
    expect(line).toBeDefined();
    const cookie = line!.split(';')[0];
    const refreshToken = decodeURIComponent(cookie.slice('refresh_token='.length));
    expect(refreshToken.length).toBeGreaterThan(0);
    return { cookie, refreshToken };
  }
  async function login(email = user.email!): Promise<Login> {
    const response = await http().post('/auth/signIn').set('Origin', origin).send({ email, password }).expect(201);
    expect(response.body).toEqual({ accessToken: expect.any(String), expiresIn: 900 });
    const tokens = response.body as Tokens;
    const browser = extract(response);
    const identity = await http().get('/auth/myUserInfo').auth(tokens.accessToken, { type: 'bearer' }).expect(200);
    expect(identity.body).toEqual({ id: expect.stringMatching(uuid), displayName: expect.any(String), sessionId: expect.stringMatching(uuid) });
    return { ...tokens, ...browser, sessionId: (identity.body as { sessionId: string }).sessionId };
  }
  const bearer = (accessToken: string) => http().get('/auth/myUserInfo').auth(accessToken, { type: 'bearer' });
  const refresh = (cookie: string) => http().post('/auth/refreshToken').set('Origin', origin).set('Cookie', cookie);

  beforeAll(async () => {
    passwordHash = await new PasswordHasher().hash(password);
    await start();
  });
  beforeEach(async () => {
    const [connection] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;
    if (connection?.database !== 'questforge_test') throw new Error('Refusing to clean a non-test database');
    await prisma.user.deleteMany();
    user = await prisma.user.create({ data: { displayName: 'Игрок', email: 'player@example.test', passwordHash }, select: { id: true, displayName: true, email: true } });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('uses the PostgreSQL refresh store registered in the production application', () => {
    expect(app!.get(AuthenticationStorage).refreshTokens).toBeInstanceOf(PrismaRefreshTokenStore);
  });
  it('keeps health public', async () => {
    await http().get('/health').expect(200).expect({ status: 'ok' });
  });
  it('sets a refresh cookie and persists only its hash, with a session tied to the JWT', async () => {
    const response = await http().post('/auth/signIn').set('Origin', origin).send({ email: user.email, password }).expect(201);
    expect(response.body).toEqual({ accessToken: expect.any(String), expiresIn: 900 });
    const browser = extract(response);
    const line = cookies(response)[0];
    expect(line).toContain('HttpOnly');
    expect(line).toContain('SameSite=Lax');
    expect(line).toContain('Path=/');
    expect(line).toContain('Max-Age=604800');
    const sessions = await prisma.session.findMany({ where: { userId: user.id }, include: { refreshTokens: true } });
    expect(sessions).toHaveLength(1);
    expect(sessions[0].revokedAt).toBeNull();
    expect(sessions[0].refreshTokens).toHaveLength(1);
    expect(sessions[0].refreshTokens[0].refreshTokenHash).not.toBe(browser.refreshToken);
    expect(sessions[0].refreshTokens[0].refreshTokenHash).toBe(createHash('sha256').update(browser.refreshToken).digest('base64url'));
    const identity = await bearer((response.body as Tokens).accessToken).expect(200);
    expect(identity.body).toEqual({ id: user.id, displayName: user.displayName, sessionId: sessions[0].id });
  });
  it('normalizes email before checking credentials', async () => {
    const signedIn = await login('  PLAYER@EXAMPLE.TEST  ');
    expect((await bearer(signedIn.accessToken).expect(200)).body.id).toBe(user.id);
  });
  it('returns identical 401 responses for wrong password, unknown user and missing hash', async () => {
    await prisma.user.create({ data: { displayName: 'Legacy', email: 'legacy@example.test' } });
    const bodies: unknown[] = [];
    for (const input of [
      { email: user.email, password: 'WrongPassword123456' },
      { email: 'unknown@example.test', password },
      { email: 'legacy@example.test', password },
    ])
      bodies.push((await http().post('/auth/signIn').set('Origin', origin).send(input).expect(401)).body);
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
    expect(await prisma.session.count()).toBe(0);
  });
  it('rejects missing bearer credentials', async () => {
    await http().get('/auth/myUserInfo').expect(401);
  });
  it('rejects a malformed bearer token', async () => {
    await bearer('not-a-jwt').expect(401);
  });

  it.each([
    { name: 'wrong key', key: 'a-different-test-key-of-at-least-thirty-two-bytes' },
    { name: 'wrong issuer', issuer: 'other-api' },
    { name: 'wrong audience', audience: 'other-web' },
    { name: 'expired token', expired: true },
    { name: 'unknown session', unknownSession: true },
    { name: 'wrong session owner', wrongOwner: true },
  ])('rejects a fixture JWT with $name', async (testCase) => {
    const signedIn = await login();
    const signer = new JwtSigner({
      key: testCase.key ?? process.env.JWT_SECRET!,
      issuer: testCase.issuer ?? 'questforge-api',
      audience: testCase.audience ?? 'questforge-web',
      ttl: '15m',
      ...(testCase.expired ? { now: () => Date.now() - 3_600_000 } : {}),
    });
    const token = signer.sign({
      sub: testCase.wrongOwner ? randomUUID() : user.id,
      sessionId: testCase.unknownSession ? randomUUID() : signedIn.sessionId,
    });
    await bearer(token).expect(401);
  });
  it.each(['revoked', 'expired', 'deleted'])('rejects access to a %s session', async (state) => {
    const signedIn = await login();
    if (state === 'deleted') await prisma.session.delete({ where: { id: signedIn.sessionId } });
    else await prisma.session.update({ where: { id: signedIn.sessionId }, data: state === 'revoked' ? { revokedAt: new Date() } : { expiresAt: new Date(0) } });
    await bearer(signedIn.accessToken).expect(401);
  });

  it.each(['/auth/signIn', '/auth/refreshToken', '/auth/signOut'])('rejects missing and foreign origins on %s', async (route) => {
    const signedIn = await login();
    for (const candidate of [undefined, 'https://other.example.test']) {
      const call = http().post(route).set('Cookie', signedIn.cookie).send({ email: user.email, password });
      if (candidate) call.set('Origin', candidate);
      await call.expect(403);
    }
    await bearer(signedIn.accessToken).expect(200);
  });
  it('rejects missing or unknown refresh cookies', async () => {
    await http().post('/auth/refreshToken').set('Origin', origin).expect(401);
    await refresh('refresh_token=unknown-token').expect(401);
  });
  it('rotates a refresh token within its existing session', async () => {
    const first = await login();
    const response = await refresh(first.cookie).expect(201);
    expect(response.body).toEqual({ accessToken: expect.any(String), expiresIn: 900 });
    const next = extract(response);
    expect(next.refreshToken).not.toBe(first.refreshToken);
    const records = await prisma.refreshToken.findMany({ where: { sessionId: first.sessionId } });
    expect(records).toHaveLength(2);
    expect(records.filter((record) => record.usedAt !== null)).toHaveLength(1);
    const identity = await bearer((response.body as Tokens).accessToken).expect(200);
    expect(identity.body.sessionId).toBe(first.sessionId);
  });
  it('revokes the family when a spent refresh token is reused', async () => {
    const first = await login();
    const updated = await refresh(first.cookie).expect(201);
    const next = extract(updated);
    await refresh(first.cookie).expect(401);
    await refresh(next.cookie).expect(401);
    await bearer(first.accessToken).expect(401);
    await bearer((updated.body as Tokens).accessToken).expect(401);
    expect((await prisma.session.findUniqueOrThrow({ where: { id: first.sessionId } })).revokedAt).not.toBeNull();
  });
  it('allows one concurrent refresh and invalidates the family after reuse is detected', async () => {
    const first = await login();
    const responses = await Promise.all([refresh(first.cookie), refresh(first.cookie)]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 401]);
    const winner = responses.find((response) => response.status === 201)!;
    await refresh(extract(winner).cookie).expect(401);
    await bearer((winner.body as Tokens).accessToken).expect(401);
  });
  it.each(['token', 'family'])('rejects an expired refresh %s', async (expired) => {
    const first = await login();
    if (expired === 'token') await prisma.refreshToken.updateMany({ where: { sessionId: first.sessionId }, data: { expiresAt: new Date(0) } });
    else await prisma.session.update({ where: { id: first.sessionId }, data: { expiresAt: new Date(0) } });
    await refresh(first.cookie).expect(401);
  });

  it('signs out the current session, clears the cookie and preserves another session', async () => {
    const first = await login();
    const second = await login();
    const response = await http().post('/auth/signOut').set('Origin', origin).set('Cookie', first.cookie).expect(204);
    const cleared = cookies(response).find((line) => line.startsWith('refresh_token='))!;
    expect(cleared).toContain('refresh_token=;');
    expect(cleared).toContain('Path=/');
    expect(cleared).toContain('HttpOnly');
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/i);
    await bearer(first.accessToken).expect(401);
    await refresh(first.cookie).expect(401);
    await bearer(second.accessToken).expect(200);
  });
  it('allows repeated logout and logout without a cookie', async () => {
    const first = await login();
    await http().post('/auth/signOut').set('Origin', origin).set('Cookie', first.cookie).expect(204);
    await http().post('/auth/signOut').set('Origin', origin).set('Cookie', first.cookie).expect(204);
    await http().post('/auth/signOut').set('Origin', origin).expect(204);
  });
  it('keeps authentication after the Nest application is recreated', async () => {
    const first = await login();
    await app!.close();
    await start();
    await bearer(first.accessToken).expect(200);
    await refresh(first.cookie).expect(201);
  });
  it('lists only the current user sessions without token hashes', async () => {
    const first = await login();
    const second = await login();
    const other = await prisma.user.create({ data: { displayName: 'Другой', email: 'other@example.test', passwordHash } });
    await login(other.email!);
    const response = await http().get('/sessions').auth(first.accessToken, { type: 'bearer' }).expect(200);
    expect(response.body).toHaveLength(2);
    const sessions = response.body as Array<Record<string, unknown>>;
    expect(sessions.map((session) => session.id).sort()).toEqual([first.sessionId, second.sessionId].sort());
    for (const session of sessions) {
      expect(Object.keys(session).sort()).toEqual(['id', 'createdAt', 'expiresAt', 'revokedAt', 'isCurrent'].sort());
      expect(session.isCurrent).toBe(session.id === first.sessionId);
    }
  });
  it('revokes a selected owned session and preserves the current session', async () => {
    const first = await login();
    const second = await login();
    await http()
      .post('/sessions/' + second.sessionId)
      .auth(first.accessToken, { type: 'bearer' })
      .expect(204);
    await bearer(second.accessToken).expect(401);
    await refresh(second.cookie).expect(401);
    await bearer(first.accessToken).expect(200);
  });
  it('does not revoke a session belonging to another user', async () => {
    const first = await login();
    const other = await prisma.user.create({ data: { displayName: 'Другой', email: 'other@example.test', passwordHash } });
    const second = await login(other.email!);
    await http()
      .post('/sessions/' + second.sessionId)
      .auth(first.accessToken, { type: 'bearer' })
      .expect(204);
    await bearer(second.accessToken).expect(200);
  });
  it('revokes other sessions via the static /sessions/others route', async () => {
    const first = await login();
    const second = await login();
    await http().post('/sessions/others').auth(first.accessToken, { type: 'bearer' }).expect(204);
    await bearer(first.accessToken).expect(200);
    await bearer(second.accessToken).expect(401);
    await refresh(second.cookie).expect(401);
  });
  it.each(['/users', '/sessions'])('requires authentication for GET %s', async (route) => {
    await http().get(route).expect(401);
  });
});
