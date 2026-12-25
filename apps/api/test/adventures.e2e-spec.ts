import type { INestApplication } from '@nestjs/common';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PasswordHasher } from '@nestjs/authentication';
import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { Adventure } from '@api/generated/prisma/client.js';
import { AppModule } from '@api/app.module.js';
import { PrismaService } from '@api/database/prisma.service.js';

type Actor = { id: string; accessToken: string };
type AdventureResponse = {
  id: string;
  ownerId: string | null;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
};
const password = 'QuestForgePassword123';
const origin = process.env.WEB_ORIGIN!;
const payload = { title: 'Потерянная кузница', description: 'Найти кузницу в горах' };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('Adventures (e2e)', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService;
  let passwordHash: string;
  let owner: Actor;
  let stranger: Actor;

  function http() {
    if (!app) throw new Error('Application did not start');
    return request(app.getHttpServer());
  }
  async function assertTestDatabase() {
    const [connection] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;
    if (connection?.database !== 'questforge_test') throw new Error('Refusing to clean a non-test database');
  }
  async function createActor(displayName: string): Promise<Actor> {
    const email = randomUUID() + '@example.test';
    const user = await prisma.user.create({ data: { displayName, email, passwordHash } });
    const response = await http().post('/auth/signIn').set('Origin', origin).send({ email, password }).expect(201);
    expect(response.body).toEqual({ accessToken: expect.any(String), expiresIn: 900 });
    return { id: user.id, accessToken: (response.body as { accessToken: string }).accessToken };
  }
  async function fixture(ownerId: string | null = owner.id, data: Partial<typeof payload> = {}) {
    return prisma.adventure.create({ data: { ...payload, ...data, ownerId } });
  }
  function publicAdventure(value: Adventure): AdventureResponse {
    return {
      id: value.id,
      ownerId: value.ownerId,
      title: value.title,
      description: value.description,
      createdAt: value.createdAt.toISOString(),
      updatedAt: value.updatedAt.toISOString(),
    };
  }

  beforeAll(async () => {
    passwordHash = await new PasswordHasher().hash(password);
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new StandardSchemaValidationPipe({ transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });
  beforeEach(async () => {
    await assertTestDatabase();
    await prisma.adventure.deleteMany();
    await prisma.user.deleteMany();
    owner = await createActor('Автор');
    stranger = await createActor('Другой автор');
  });
  afterAll(async () => {
    try {
      if (prisma) {
        await assertTestDatabase();
        await prisma.adventure.deleteMany();
        await prisma.user.deleteMany();
      }
    } finally {
      await app?.close();
    }
  });

  it('creates an owned adventure and persists its public fields', async () => {
    const response = await http().post('/adventures').auth(owner.accessToken, { type: 'bearer' }).send(payload).expect(201);
    expect(response.body).toEqual({
      ...payload,
      id: expect.stringMatching(uuid),
      ownerId: owner.id,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    const created = response.body as AdventureResponse;
    const stored = await prisma.adventure.findUniqueOrThrow({ where: { id: created.id } });
    expect(response.body).toEqual(publicAdventure(stored));
    expect(await prisma.adventure.count()).toBe(1);
    await http()
      .get('/adventures/' + created.id)
      .auth(owner.accessToken, { type: 'bearer' })
      .expect(200)
      .expect(created);
  });
  it('normalizes title and description before persistence', async () => {
    const response = await http()
      .post('/adventures')
      .auth(owner.accessToken, { type: 'bearer' })
      .send({ title: '  Кузница  ', description: '  Найти вход  ' })
      .expect(201);
    const stored = await prisma.adventure.findUniqueOrThrow({ where: { id: (response.body as AdventureResponse).id } });
    expect(stored.title).toBe('Кузница');
    expect(stored.description).toBe('Найти вход');
  });
  it('returns an empty list for an owner without adventures', async () => {
    await fixture(stranger.id);
    await http().get('/adventures').auth(owner.accessToken, { type: 'bearer' }).expect(200).expect([]);
  });
  it('lists only own adventures and excludes foreign and ownerless records', async () => {
    const first = await fixture(owner.id, { title: 'Первое' });
    const second = await fixture(owner.id, { title: 'Второе' });
    await fixture(stranger.id);
    await fixture(null);
    const response = await http().get('/adventures').auth(owner.accessToken, { type: 'bearer' }).expect(200);
    expect(response.body).toHaveLength(2);
    expect(response.body).toEqual(expect.arrayContaining([publicAdventure(first), publicAdventure(second)]));
  });
  it('orders own adventures by latest update', async () => {
    const older = await fixture(owner.id, { title: 'Старое' });
    const newer = await fixture(owner.id, { title: 'Новое' });
    await prisma.adventure.update({ where: { id: older.id }, data: { updatedAt: new Date('2020-01-01T00:00:00Z') } });
    await prisma.adventure.update({ where: { id: newer.id }, data: { updatedAt: new Date('2021-01-01T00:00:00Z') } });
    const response = await http().get('/adventures').auth(owner.accessToken, { type: 'bearer' }).expect(200);
    expect((response.body as AdventureResponse[]).map((item) => item.id)).toEqual([newer.id, older.id]);
  });
  it('reads an own adventure inserted directly into PostgreSQL', async () => {
    const adventure = await fixture();
    await http()
      .get('/adventures/' + adventure.id)
      .auth(owner.accessToken, { type: 'bearer' })
      .expect(200)
      .expect(publicAdventure(adventure));
  });

  it.each([
    { name: 'title', patch: { title: 'Новое название' } },
    { name: 'description', patch: { description: 'Новое описание' } },
    { name: 'both fields', patch: { title: 'Новое название', description: 'Новое описание' } },
  ])('partially updates $name without changing unrelated fields', async ({ patch }) => {
    const adventure = await fixture();
    const previous = await prisma.adventure.update({ where: { id: adventure.id }, data: { updatedAt: new Date('2020-01-01T00:00:00Z') } });
    const response = await http()
      .patch('/adventures/' + adventure.id)
      .auth(owner.accessToken, { type: 'bearer' })
      .send(patch)
      .expect(200);
    const stored = await prisma.adventure.findUniqueOrThrow({ where: { id: adventure.id } });
    expect(stored).toMatchObject({ ...payload, ...patch, id: previous.id, ownerId: owner.id, createdAt: previous.createdAt });
    expect(stored.updatedAt.getTime()).toBeGreaterThan(previous.updatedAt.getTime());
    expect(response.body).toEqual(publicAdventure(stored));
  });
  it('trims fields in a partial update', async () => {
    const adventure = await fixture();
    await http()
      .patch('/adventures/' + adventure.id)
      .auth(owner.accessToken, { type: 'bearer' })
      .send({ title: '  Новое  ' })
      .expect(200);
    expect(await prisma.adventure.findUniqueOrThrow({ where: { id: adventure.id } })).toMatchObject({ title: 'Новое', description: payload.description });
  });
  it('deletes only the selected own adventure and returns an empty 204 response', async () => {
    const selected = await fixture();
    const preserved = await fixture(owner.id, { title: 'Оставить' });
    const foreign = await fixture(stranger.id);
    const response = await http()
      .delete('/adventures/' + selected.id)
      .auth(owner.accessToken, { type: 'bearer' })
      .expect(204);
    expect(response.text).toBe('');
    expect(await prisma.adventure.findUnique({ where: { id: selected.id } })).toBeNull();
    expect(await prisma.adventure.findMany({ orderBy: { id: 'asc' } })).toEqual([preserved, foreign].sort((a, b) => a.id.localeCompare(b.id)));
    await http()
      .get('/adventures/' + selected.id)
      .auth(owner.accessToken, { type: 'bearer' })
      .expect(404);
  });

  it.each(['get', 'patch', 'delete'] as const)('returns 404 for %s on a foreign adventure and preserves the record', async (method) => {
    const foreign = await fixture(stranger.id);
    const call = http()
      [method]('/adventures/' + foreign.id)
      .auth(owner.accessToken, { type: 'bearer' });
    if (method === 'patch') call.send({ title: 'Чужое изменение' });
    await call.expect(404);
    expect(await prisma.adventure.findUniqueOrThrow({ where: { id: foreign.id } })).toEqual(foreign);
  });
  it.each(['get', 'patch', 'delete'] as const)('returns 404 for %s on a missing valid UUID', async (method) => {
    const call = http()
      [method]('/adventures/' + randomUUID())
      .auth(owner.accessToken, { type: 'bearer' });
    if (method === 'patch') call.send({ title: 'Новое' });
    await call.expect(404);
  });
  it.each(['get', 'patch', 'delete'] as const)('returns 400 for %s with a malformed UUID', async (method) => {
    const call = http()[method]('/adventures/not-a-uuid').auth(owner.accessToken, { type: 'bearer' });
    if (method === 'patch') call.send({ title: 'Новое' });
    await call.expect(400);
  });

  it.each([null, 'not-a-uuid', 'other-user'] as const)('ignores a spoofed ownerId=%s on create', async (value) => {
    const ownerId = value === 'other-user' ? stranger.id : value;
    const response = await http()
      .post('/adventures')
      .auth(owner.accessToken, { type: 'bearer' })
      .send({ ...payload, ownerId })
      .expect(201);
    expect(response.body.ownerId).toBe(owner.id);
    expect((await prisma.adventure.findUniqueOrThrow({ where: { id: (response.body as AdventureResponse).id } })).ownerId).toBe(owner.id);
  });
  it('ignores client id, ownerId and timestamps in a partial update', async () => {
    const adventure = await fixture();
    const response = await http()
      .patch('/adventures/' + adventure.id)
      .auth(owner.accessToken, { type: 'bearer' })
      .send({ title: 'Разрешённое изменение', ownerId: stranger.id, id: randomUUID(), createdAt: '2000-01-01T00:00:00Z', updatedAt: '2000-01-01T00:00:00Z' })
      .expect(200);
    const stored = await prisma.adventure.findUniqueOrThrow({ where: { id: adventure.id } });
    expect(stored).toMatchObject({
      id: adventure.id,
      ownerId: owner.id,
      createdAt: adventure.createdAt,
      description: adventure.description,
      title: 'Разрешённое изменение',
    });
    expect(response.body).toEqual(publicAdventure(stored));
  });
  it('does not let a forged ownerId transfer a foreign adventure', async () => {
    const foreign = await fixture(stranger.id);
    await http()
      .patch('/adventures/' + foreign.id)
      .auth(owner.accessToken, { type: 'bearer' })
      .send({ title: 'Захват', ownerId: owner.id })
      .expect(404);
    expect(await prisma.adventure.findUniqueOrThrow({ where: { id: foreign.id } })).toEqual(foreign);
  });

  const invalidFields = [
    { name: 'null title', values: { title: null } },
    { name: 'numeric title', values: { title: 123 } },
    { name: 'empty title', values: { title: '' } },
    { name: 'blank title', values: { title: '   ' } },
    { name: 'null description', values: { description: null } },
    { name: 'numeric description', values: { description: 123 } },
    { name: 'empty description', values: { description: '' } },
    { name: 'blank description', values: { description: '   ' } },
  ];
  it.each(invalidFields)('rejects create with $name without storing a record', async ({ values }) => {
    await http()
      .post('/adventures')
      .auth(owner.accessToken, { type: 'bearer' })
      .send({ ...payload, ...values })
      .expect(400);
    expect(await prisma.adventure.count()).toBe(0);
  });
  it.each([{ description: 'Описание' }, { title: 'Название' }, {}])('rejects missing required create fields %#', async (body) => {
    await http().post('/adventures').auth(owner.accessToken, { type: 'bearer' }).send(body).expect(400);
    expect(await prisma.adventure.count()).toBe(0);
  });
  it.each(invalidFields)('rejects PATCH with $name without changing the record', async ({ values }) => {
    const adventure = await fixture();
    await http()
      .patch('/adventures/' + adventure.id)
      .auth(owner.accessToken, { type: 'bearer' })
      .send(values)
      .expect(400);
    expect(await prisma.adventure.findUniqueOrThrow({ where: { id: adventure.id } })).toEqual(adventure);
  });
  it.each([{}, { ownerId: 'spoofed' }, { unsupported: 'value' }])('rejects PATCH without any supported field %#', async (body) => {
    const adventure = await fixture();
    await http()
      .patch('/adventures/' + adventure.id)
      .auth(owner.accessToken, { type: 'bearer' })
      .send(body)
      .expect(400);
    expect(await prisma.adventure.findUniqueOrThrow({ where: { id: adventure.id } })).toEqual(adventure);
  });
  it.each(['list', 'read', 'create', 'update', 'delete'] as const)('rejects unauthenticated %s without changing database state', async (operation) => {
    const adventure = await fixture();
    const url = '/adventures/' + adventure.id;
    const call =
      operation === 'list'
        ? http().get('/adventures')
        : operation === 'read'
          ? http().get(url)
          : operation === 'create'
            ? http().post('/adventures').send(payload)
            : operation === 'update'
              ? http().patch(url).send({ title: 'Запрещено' })
              : http().delete(url);
    await call.expect(401);
    expect(await prisma.adventure.findMany()).toEqual([adventure]);
  });
});
