import { randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '@api/app.module.js';
import { PrismaService } from '@api/database/prisma.service.js';
import type { AdventureSnapshot } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';

type Actor = { id: string; accessToken: string };
const password = 'QuestForgePassword123';
const start = { id: randomUUID(), sceneType: 'START', name: 'Gate', description: null } as const;
const middle = { id: randomUUID(), sceneType: 'SCENE', name: 'Forest', description: 'Follow the path' } as const;
const end = { id: randomUUID(), sceneType: 'END', name: 'Castle', description: null } as const;
const first = { id: randomUUID(), sourceSceneId: start.id, targetSceneId: middle.id, description: 'Enter the forest' };
const last = { id: randomUUID(), sourceSceneId: middle.id, targetSceneId: end.id, description: null };
const snapshot: AdventureSnapshot = {
  schemaVersion: 1,
  title: 'The northern gate',
  description: 'Reach the castle',
  scenes: [start, middle, end],
  transitions: [first, last],
};

describe('Playthroughs (e2e)', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService;
  let player: Actor;
  let author: Actor;
  let adventureId: string | undefined;
  let adventureVersionId: string;
  const actorIds: string[] = [];

  function http() {
    if (!app) throw new Error('Application did not start');
    return request(app.getHttpServer());
  }

  function create(actor = player, versionId = adventureVersionId) {
    return http().post('/playthroughs').auth(actor.accessToken, { type: 'bearer' }).send({ adventureVersionId: versionId });
  }

  function read(playthroughId: string, actor = player) {
    return http()
      .get('/playthroughs/' + playthroughId)
      .auth(actor.accessToken, { type: 'bearer' });
  }

  function advance(playthroughId: string, transitionId: string, revision: number, actor = player) {
    return http()
      .post('/playthroughs/' + playthroughId + '/advance')
      .auth(actor.accessToken, { type: 'bearer' })
      .send({ transitionId, revision });
  }

  async function createActor(passwordHash: string): Promise<Actor> {
    const email = randomUUID() + '@example.test';
    const { id } = await prisma.user.create({ data: { email, passwordHash, displayName: 'Player' } });
    actorIds.push(id);
    const response = await http().post('/auth/signIn').set('Origin', process.env.WEB_ORIGIN!).send({ email, password }).expect(201);
    return { id, accessToken: (response.body as { accessToken: string }).accessToken };
  }

  async function startPlaythrough(actor = player): Promise<string> {
    const response = await create(actor).expect(201);
    return (response.body as { id: string }).id;
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new StandardSchemaValidationPipe({ transform: true }));
    await app.init();
    prisma = app.get(PrismaService);

    const [row] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;
    if (row?.database !== 'questforge_test') throw new Error('Playthrough e2e requires questforge_test');

    const passwordHash = await new PasswordHasher().hash(password);
    player = await createActor(passwordHash);
    author = await createActor(passwordHash);
    const adventure = await prisma.adventure.create({
      data: { ownerId: author.id, title: 'Current draft title', description: snapshot.description },
    });
    adventureId = adventure.id;
    const version = await prisma.adventureVersion.create({
      data: { adventureId, title: snapshot.title, version: 1, draftRevision: 0, snapshot },
    });
    adventureVersionId = version.id;
  });

  afterEach(async () => {
    if (actorIds.length > 0) await prisma.playthrough.deleteMany({ where: { userId: { in: actorIds } } });
  });

  afterAll(async () => {
    try {
      if (actorIds.length > 0) await prisma.playthrough.deleteMany({ where: { userId: { in: actorIds } } });
      if (adventureId) {
        await prisma.adventureVersion.deleteMany({ where: { adventureId } });
        await prisma.adventure.delete({ where: { id: adventureId } });
      }
      if (actorIds.length > 0) await prisma.user.deleteMany({ where: { id: { in: actorIds } } });
    } finally {
      await app?.close();
    }
  });

  it('starts on the published START scene and returns only the public state', async () => {
    const response = await create(player, adventureVersionId.toUpperCase()).expect(201);
    const { id } = response.body as { id: string };
    const stored = await prisma.playthrough.findUniqueOrThrow({ where: { id } });

    expect(stored).toMatchObject({ userId: player.id, currentSceneId: start.id });
    expect(response.body).toEqual({
      id,
      adventureVersionId,
      status: 'IN_PROGRESS',
      revision: 0,
      startedAt: stored.startedAt.toISOString(),
      updatedAt: stored.updatedAt.toISOString(),
      completedAt: null,
      currentScene: start,
      availableTransitions: [{ id: first.id, description: first.description }],
    });
    await read(id)
      .expect(200)
      .expect(response.body as object);
  });

  it('advances to the next scene, completes at END and rejects further moves', async () => {
    const id = await startPlaythrough();
    const progressing = await advance(id, first.id.toUpperCase(), 0).expect(200);
    expect(progressing.body).toMatchObject({
      status: 'IN_PROGRESS',
      revision: 1,
      completedAt: null,
      currentScene: middle,
      availableTransitions: [{ id: last.id, description: last.description }],
    });

    const completed = await advance(id, last.id, 1).expect(200);
    const stored = await prisma.playthrough.findUniqueOrThrow({ where: { id } });
    expect(stored).toMatchObject({ status: 'COMPLETED', currentSceneId: end.id, revision: 2, completedAt: expect.any(Date) });
    expect(completed.body).toMatchObject({
      status: 'COMPLETED',
      revision: 2,
      completedAt: stored.completedAt?.toISOString(),
      currentScene: end,
      availableTransitions: [],
    });

    const rejected = await advance(id, last.id, 2).expect(409);
    expect(rejected.body).toMatchObject({ code: 'PLAYTHROUGH_COMPLETED' });
    await read(id)
      .expect(200)
      .expect(completed.body as object);
  });

  it('returns 400 for a transition from a different scene without changing the state', async () => {
    const id = await startPlaythrough();
    const before = await read(id).expect(200);
    const rejected = await advance(id, last.id, 0).expect(400);
    expect(rejected.body).toMatchObject({ code: 'INVALID_TRANSITION', message: 'Transition is not available' });
    await read(id)
      .expect(200)
      .expect(before.body as object);
  });

  it('rejects a stale revision even when the requested transition is currently available', async () => {
    const id = await startPlaythrough();
    const saved = await advance(id, first.id, 0).expect(200);
    const rejected = await advance(id, last.id, 0).expect(409);
    expect(rejected.body).toMatchObject({ code: 'REVISION_CONFLICT', message: 'Playthrough revision conflict' });
    await read(id)
      .expect(200)
      .expect(saved.body as object);
  });

  it('accepts only one concurrent advance for the same revision', async () => {
    const id = await startPlaythrough();
    const results = await Promise.all([advance(id, first.id, 0), advance(id, first.id, 0)]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    const stored = await read(id).expect(200);
    expect(stored.body).toMatchObject({ currentScene: middle, revision: 1 });
  });

  it('returns 404 for an unknown published version and creates no playthrough', async () => {
    const missing = await create(player, randomUUID()).expect(404);
    expect(missing.body).toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
    expect(await prisma.playthrough.count({ where: { userId: player.id } })).toBe(0);
  });

  it('hides another player’s playthrough and prevents advances on it', async () => {
    const id = await startPlaythrough();
    await read(id, author).expect(404);
    await advance(id, first.id, 0, author).expect(404);
    await read(randomUUID()).expect(404);
    expect((await read(id).expect(200)).body).toMatchObject({ currentScene: start, revision: 0 });
  });

  it('requires authentication on all four endpoints', async () => {
    const id = await startPlaythrough();
    await http().post('/playthroughs').send({ adventureVersionId }).expect(401);
    await http().get('/playthroughs').expect(401);
    await http()
      .get('/playthroughs/' + id)
      .expect(401);
    await http()
      .post('/playthroughs/' + id + '/advance')
      .send({ transitionId: first.id, revision: 0 })
      .expect(401);
  });

  it('lists only the caller’s playthroughs, newest update first, with published version metadata', async () => {
    const older = await startPlaythrough();
    const newer = await startPlaythrough();
    await startPlaythrough(author);
    const [olderRow, newerRow] = await Promise.all([
      prisma.playthrough.update({ where: { id: older }, data: { updatedAt: new Date('2026-01-01T10:00:00Z') } }),
      prisma.playthrough.update({ where: { id: newer }, data: { updatedAt: new Date('2026-01-02T10:00:00Z') } }),
    ]);

    const response = await http().get('/playthroughs').auth(player.accessToken, { type: 'bearer' }).expect(200);
    expect(response.body).toEqual(
      [newerRow, olderRow].map((row) => ({
        id: row.id,
        adventureVersionId,
        adventureVersion: { title: snapshot.title, version: 1 },
        status: 'IN_PROGRESS',
        startedAt: row.startedAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        completedAt: null,
      })),
    );
  });

  it('keeps an existing playthrough pinned to its version when a newer version is published', async () => {
    const id = await startPlaythrough();
    const newStart = { ...start, id: randomUUID(), name: 'South gate' };
    const newEntry = { ...first, id: randomUUID(), sourceSceneId: newStart.id };
    const newerSnapshot = { ...snapshot, title: 'The southern gate', scenes: [newStart, middle, end], transitions: [newEntry, last] };
    const version = await prisma.adventureVersion.create({
      data: { adventureId: adventureId!, title: newerSnapshot.title, version: 2, draftRevision: 1, snapshot: newerSnapshot },
    });

    const current = await read(id).expect(200);
    expect(current.body).toMatchObject({ adventureVersionId, currentScene: start, availableTransitions: [{ id: first.id }] });
    await advance(id, newEntry.id, 0).expect(400);
    const advanced = await advance(id, first.id, 0).expect(200);
    expect(advanced.body).toMatchObject({ adventureVersionId, currentScene: middle, revision: 1 });

    const newest = await create(player, version.id).expect(201);
    expect(newest.body).toMatchObject({ adventureVersionId: version.id, currentScene: newStart, availableTransitions: [{ id: newEntry.id }] });
  });

  it('rejects malformed identifiers and invalid revisions without applying a move', async () => {
    await create(player, 'not-a-uuid').expect(400);
    await read('not-a-uuid').expect(400);

    const id = await startPlaythrough();
    await advance(id, 'not-a-uuid', 0).expect(400);
    await advance(id, first.id, -1).expect(400);
    await advance(id, first.id, 0.5).expect(400);
    expect((await read(id).expect(200)).body).toMatchObject({ currentScene: start, revision: 0 });
  });
});
