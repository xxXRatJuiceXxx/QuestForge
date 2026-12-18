import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { publicUserSelect } from '@api/users/user.projection.js';
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '@api/app.module.js';
import { PrismaService } from '@api/database/prisma.service.js';
import type { User } from '@api/users/user.type.js';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  async function startApplication(): Promise<void> {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new StandardSchemaValidationPipe({ transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  }

  beforeEach(async () => {
    await startApplication();

    const [connection] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;

    if (connection?.database !== 'questforge_test') {
      throw new Error('Очистка разрешена только в questforge_test');
    }

    await prisma.user.deleteMany();
  });

  it('/ (GET)', async () => {
    await request(app.getHttpServer()).get('/').expect(404);
  });

  it('/health (GET)', async () => {
    await request(app.getHttpServer()).get('/health').expect(200).expect({ status: 'ok' });
  });

  it('GET /users returns an empty list when the database is empty', async () => {
    await request(app.getHttpServer()).get('/users').expect(200).expect([]);
  });

  it('GET /users returns users inserted directly into the database', async () => {
    const fixtures = await Promise.all([
      prisma.user.create({ select: publicUserSelect, data: { displayName: 'Игрок' } }),
      prisma.user.create({ select: publicUserSelect, data: { displayName: 'Следопыт' } }),
    ]);

    const response = await request(app.getHttpServer()).get('/users').expect(200);

    expect(response.body).toHaveLength(fixtures.length);
    expect(response.body).toEqual(expect.arrayContaining(fixtures));
  });

  it('GET /users/:id returns a database fixture', async () => {
    const fixture = await prisma.user.create({ select: publicUserSelect, data: { displayName: 'Игрок' } });

    await request(app.getHttpServer())
      .get('/users/' + fixture.id)
      .expect(200)
      .expect(fixture);
  });

  it('GET /users/:id returns 404 for an unknown valid UUID', async () => {
    await request(app.getHttpServer())
      .get('/users/' + randomUUID())
      .expect(404);
  });

  it('GET /users/:id returns 400 for a malformed UUID', async () => {
    await request(app.getHttpServer()).get('/users/not-a-uuid').expect(400);
  });

  it('POST /users persists a generated UUID and makes the user available through GET', async () => {
    const displayName = 'Следопыт';
    const response = await request(app.getHttpServer()).post('/users').send({ displayName, email: 'player@example.test' }).expect(201);

    expect(response.body).toEqual({ id: expect.stringMatching(uuidPattern), displayName });
    const created = response.body as User;

    expect(await prisma.user.findUnique({ select: publicUserSelect, where: { id: created.id } })).toEqual(created);

    await request(app.getHttpServer())
      .get('/users/' + created.id)
      .expect(200)
      .expect(created);
    await request(app.getHttpServer()).get('/users').expect(200).expect([created]);
  });

  it.each([
    { name: 'valid UUID', id: randomUUID() },
    { name: 'malformed UUID', id: 'client-controlled-id' },
  ])('POST /users ignores a client-supplied $name', async ({ id: clientId }) => {
    const displayName = 'Следопыт';
    const response = await request(app.getHttpServer()).post('/users').send({ id: clientId, displayName, email: 'player@example.test' }).expect(201);

    expect(response.body).toEqual({ id: expect.stringMatching(uuidPattern), displayName });
    const created = response.body as User;

    expect(created.id).not.toBe(clientId);
    expect(await prisma.user.findMany({ select: publicUserSelect })).toEqual([created]);
  });

  it('POST /users stores only the supported displayName field', async () => {
    const displayName = 'Следопыт';
    const response = await request(app.getHttpServer()).post('/users').send({ displayName, email: 'player@example.test', unrecognizedField: 'ignored' }).expect(201);

    expect(response.body).toEqual({ id: expect.stringMatching(uuidPattern), displayName });
    expect(await prisma.user.findMany({ select: publicUserSelect })).toEqual([response.body]);
  });

  it('keeps a created user after closing and recreating the Nest application', async () => {
    const displayName = 'Постоянный пользователь';
    const response = await request(app.getHttpServer()).post('/users').send({ displayName, email: 'player@example.test' }).expect(201);
    expect(response.body).toEqual({ id: expect.stringMatching(uuidPattern), displayName });
    const created = response.body as User;
    const previousPrisma = prisma;

    await app.close();
    await startApplication();

    expect(prisma).not.toBe(previousPrisma);
    await request(app.getHttpServer())
      .get('/users/' + created.id)
      .expect(200)
      .expect(created);
    expect(await prisma.user.findUnique({ select: publicUserSelect, where: { id: created.id } })).toEqual(created);
  });

  it('connects to questforge_test through Prisma', async () => {
    const [connection] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;
    expect(connection?.database).toBe('questforge_test');
  });

  describe('registration and credentials', () => {
    const password = 'QuestForgePassword123';
    const credentials = { displayName: 'Игрок', email: 'player@example.test', password };

    it('registers a normalized user, stores a verifiable hash, and exposes only public fields', async () => {
      const clientId = randomUUID();
      const response = await request(app.getHttpServer())
        .post('/auth/signUp')
        .send({ ...credentials, displayName: '  Игрок  ', email: '  PLAYER@Example.Test  ', id: clientId, passwordHash: 'client-controlled-hash' })
        .expect(201);

      expect(response.body).toEqual({ id: expect.stringMatching(uuidPattern), displayName: 'Игрок' });
      const created = response.body as User;
      expect(created.id).not.toBe(clientId);
      const stored = await prisma.user.findUniqueOrThrow({ where: { id: created.id } });
      expect(stored.email).toBe('player@example.test');
      expect(stored.passwordHash).toEqual(expect.any(String));
      expect(stored.passwordHash).not.toBe(password);
      expect(stored.passwordHash).not.toBe('client-controlled-hash');
      expect(await app.get(PasswordHasher).verify(password, stored.passwordHash!)).toBe(true);
      expect(await prisma.user.count()).toBe(1);

      await request(app.getHttpServer())
        .get('/users/' + created.id)
        .expect(200)
        .expect(created);
      await request(app.getHttpServer()).get('/users').expect(200).expect([created]);
    });

    it('returns 409 for a duplicate normalized email and preserves the original account', async () => {
      const first = await request(app.getHttpServer()).post('/auth/signUp').send(credentials).expect(201);
      const stored = await prisma.user.findUniqueOrThrow({ where: { id: (first.body as User).id } });
      await request(app.getHttpServer())
        .post('/auth/signUp')
        .send({ ...credentials, email: '  PLAYER@EXAMPLE.TEST  ', displayName: 'Другой игрок', password: 'AnotherPassword12345' })
        .expect(409);
      expect(await prisma.user.count()).toBe(1);
      expect(await prisma.user.findUniqueOrThrow({ where: { id: stored.id } })).toEqual(stored);
    });

    it('allows exactly one of two concurrent registrations for the same normalized email', async () => {
      const responses = await Promise.all([
        request(app.getHttpServer()).post('/auth/signUp').send(credentials),
        request(app.getHttpServer())
          .post('/auth/signUp')
          .send({ ...credentials, email: 'PLAYER@EXAMPLE.TEST' }),
      ]);
      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
      expect(await prisma.user.count({ where: { email: credentials.email } })).toBe(1);
    });

    it.each([
      { name: 'missing password', body: { displayName: 'Игрок', email: 'player@example.test' } },
      { name: 'null password', body: { ...credentials, password: null } },
      { name: 'numeric password', body: { ...credentials, password: 123456789012345 } },
      { name: 'short password', body: { ...credentials, password: '12345678901234' } },
      { name: 'long password', body: { ...credentials, password: 'x'.repeat(129) } },
      { name: 'invalid email', body: { ...credentials, email: 'not-an-email' } },
      { name: 'missing email', body: { displayName: 'Игрок', password } },
      { name: 'blank display name', body: { ...credentials, displayName: '   ' } },
      { name: 'missing display name', body: { email: 'player@example.test', password } },
      { name: 'client hash without password', body: { displayName: 'Игрок', email: 'player@example.test', passwordHash: 'client-hash' } },
    ])('rejects $name without creating an account', async ({ body }) => {
      await request(app.getHttpServer()).post('/auth/signUp').send(body).expect(400);
      expect(await prisma.user.count()).toBe(0);
    });

    it('accepts passwords of 15 and 128 characters without trimming their whitespace', async () => {
      for (const [index, boundaryPassword] of [' ' + 'x'.repeat(13) + ' ', 'y'.repeat(128)].entries()) {
        const response = await request(app.getHttpServer())
          .post('/auth/signUp')
          .send({ ...credentials, email: 'boundary-' + index + '@example.test', password: boundaryPassword })
          .expect(201);
        const stored = await prisma.user.findUniqueOrThrow({ where: { id: (response.body as User).id } });
        expect(await app.get(PasswordHasher).verify(boundaryPassword, stored.passwordHash!)).toBe(true);
        if (index === 0) expect(await app.get(PasswordHasher).verify(boundaryPassword.trim(), stored.passwordHash!)).toBe(false);
      }
    });

    it('signs in with a normalized email and returns only the account id', async () => {
      const registered = await request(app.getHttpServer()).post('/auth/signUp').send(credentials).expect(201);
      const response = await request(app.getHttpServer()).post('/auth/signIn').send({ email: '  PLAYER@EXAMPLE.TEST  ', password }).expect(201);
      expect(response.text).toBe((registered.body as User).id);
    });

    it('returns the same 401 for a wrong password, unknown email and a legacy account without a hash', async () => {
      await request(app.getHttpServer()).post('/auth/signUp').send(credentials).expect(201);
      await prisma.user.create({ data: { displayName: 'Учебный пользователь', email: 'legacy@example.test' } });
      const bodies: unknown[] = [];
      for (const input of [
        { email: credentials.email, password: 'IncorrectPassword123' },
        { email: 'unknown@example.test', password },
        { email: 'legacy@example.test', password },
      ]) {
        const response = await request(app.getHttpServer()).post('/auth/signIn').send(input).expect(401);
        bodies.push(response.body);
      }
      expect(bodies[1]).toEqual(bodies[0]);
      expect(bodies[2]).toEqual(bodies[0]);
    });

    it.each([{ email: 'invalid-email', password }, { email: credentials.email }, { email: credentials.email, password: null }])(
      'rejects malformed sign-in input %#',
      async (body) => {
        await request(app.getHttpServer()).post('/auth/signIn').send(body).expect(400);
      },
    );
  });

  afterEach(async () => {
    await app?.close();
  });
});
