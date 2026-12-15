import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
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
    const fixtures = await Promise.all([prisma.user.create({ data: { displayName: 'Игрок' } }), prisma.user.create({ data: { displayName: 'Следопыт' } })]);

    const response = await request(app.getHttpServer()).get('/users').expect(200);

    expect(response.body).toHaveLength(fixtures.length);
    expect(response.body).toEqual(expect.arrayContaining(fixtures));
  });

  it('GET /users/:id returns a database fixture', async () => {
    const fixture = await prisma.user.create({ data: { displayName: 'Игрок' } });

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
    const response = await request(app.getHttpServer()).post('/users').send({ displayName }).expect(201);

    expect(response.body).toEqual({ id: expect.stringMatching(uuidPattern), displayName });
    const created = response.body as User;

    expect(await prisma.user.findUnique({ where: { id: created.id } })).toEqual(created);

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
    const response = await request(app.getHttpServer()).post('/users').send({ id: clientId, displayName }).expect(201);

    expect(response.body).toEqual({ id: expect.stringMatching(uuidPattern), displayName });
    const created = response.body as User;

    expect(created.id).not.toBe(clientId);
    expect(await prisma.user.findMany()).toEqual([created]);
  });

  it('POST /users stores only the supported displayName field', async () => {
    const displayName = 'Следопыт';
    const response = await request(app.getHttpServer()).post('/users').send({ displayName, unrecognizedField: 'ignored' }).expect(201);

    expect(response.body).toEqual({ id: expect.stringMatching(uuidPattern), displayName });
    expect(await prisma.user.findMany()).toEqual([response.body]);
  });

  it('keeps a created user after closing and recreating the Nest application', async () => {
    const displayName = 'Постоянный пользователь';
    const response = await request(app.getHttpServer()).post('/users').send({ displayName }).expect(201);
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
    expect(await prisma.user.findUnique({ where: { id: created.id } })).toEqual(created);
  });

  it('connects to questforge_test through Prisma', async () => {
    const [connection] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;
    expect(connection?.database).toBe('questforge_test');
  });

  afterEach(async () => {
    await app?.close();
  });
});
