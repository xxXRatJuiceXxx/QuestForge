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
type PublishedVersion = { id: string; adventureId: string; version: number; draftRevision: number; publishedAt: string };
const password = 'QuestForgePassword123';
const metadata = { title: 'Moonlit gate', description: 'Reach the castle' };

describe('Adventure publication (e2e)', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService;
  let owner: Actor;
  let stranger: Actor;
  const actorIds: string[] = [];
  const adventureIds: string[] = [];

  function http() {
    if (!app) throw new Error('Application did not start');
    return request(app.getHttpServer());
  }

  function publishUrl(adventureId: string) {
    return '/adventures/' + adventureId + '/publish';
  }

  function publish(adventureId: string, draftRevision: number, actor = owner) {
    return http().post(publishUrl(adventureId)).auth(actor.accessToken, { type: 'bearer' }).send({ draftRevision });
  }

  async function createActor(passwordHash: string): Promise<Actor> {
    const email = randomUUID() + '@example.test';
    const { id } = await prisma.user.create({ data: { email, passwordHash, displayName: 'Quest author' } });
    actorIds.push(id);
    const response = await http().post('/auth/signIn').set('Origin', process.env.WEB_ORIGIN!).send({ email, password }).expect(201);
    return { id, accessToken: (response.body as { accessToken: string }).accessToken };
  }

  async function createDraft() {
    const { id } = await prisma.adventure.create({ data: { ...metadata, ownerId: owner.id } });
    adventureIds.push(id);
    return id;
  }

  async function createPublishableDraft() {
    const adventureId = await createDraft();
    const start = { id: randomUUID(), sceneType: 'START', name: 'Gate', description: null } as const;
    const end = { id: randomUUID(), sceneType: 'END', name: 'Castle', description: 'You made it' } as const;
    const transition = { id: randomUUID(), sourceSceneId: start.id, targetSceneId: end.id, description: 'Go' };
    await prisma.scene.createMany({
      data: [
        { ...start, adventureId, coordinateX: 10, coordinateY: 40 },
        { ...end, adventureId, coordinateX: 25, coordinateY: 70 },
      ],
    });
    await prisma.transition.create({ data: { ...transition, adventureId } });
    const snapshot: AdventureSnapshot = { ...metadata, schemaVersion: 1, scenes: [start, end], transitions: [transition] };
    return { adventureId, snapshot };
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new StandardSchemaValidationPipe({ transform: true }));
    await app.init();
    prisma = app.get(PrismaService);

    const [row] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;
    if (row?.database !== 'questforge_test') throw new Error('Publication e2e requires questforge_test');

    const passwordHash = await new PasswordHasher().hash(password);
    owner = await createActor(passwordHash);
    stranger = await createActor(passwordHash);
  });

  afterAll(async () => {
    try {
      if (adventureIds.length > 0) {
        await prisma.adventureVersion.deleteMany({ where: { adventureId: { in: adventureIds } } });
        await prisma.adventure.deleteMany({ where: { id: { in: adventureIds } } });
      }
      if (actorIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: actorIds } } });
      }
    } finally {
      await app?.close();
    }
  });

  it('creates version 1 and stores the snapshot while returning only public metadata', async () => {
    const { adventureId, snapshot } = await createPublishableDraft();
    const response = await publish(adventureId, 0).expect(201);
    const version = response.body as PublishedVersion;
    const stored = await prisma.adventureVersion.findUniqueOrThrow({ where: { id: version.id } });

    expect(response.body).toEqual({ id: stored.id, adventureId, version: 1, draftRevision: 0, publishedAt: stored.publishedAt.toISOString() });
    expect(stored.snapshot).toEqual({ ...snapshot, scenes: expect.arrayContaining(snapshot.scenes) });
    expect((stored.snapshot as AdventureSnapshot).scenes).toHaveLength(snapshot.scenes.length);
  });

  it('returns 409 when the owner deletes a published adventure and preserves the published version', async () => {
    const { adventureId } = await createPublishableDraft();
    const published = await publish(adventureId, 0).expect(201);
    const { id } = published.body as PublishedVersion;
    const before = await prisma.adventureVersion.findUniqueOrThrow({ where: { id } });

    await http()
      .delete('/adventures/' + adventureId)
      .auth(stranger.accessToken, { type: 'bearer' })
      .expect(404);
    const deletion = await http()
      .delete('/adventures/' + adventureId)
      .auth(owner.accessToken, { type: 'bearer' })
      .expect(409);
    expect(deletion.body).toMatchObject({ code: 'RESOURCE_CONFLICT', message: 'Published adventures cannot be deleted' });

    expect(await prisma.adventure.findUniqueOrThrow({ where: { id: adventureId } })).toMatchObject({ ownerId: owner.id });
    expect(await prisma.adventureVersion.findUniqueOrThrow({ where: { id } })).toEqual(before);
  });

  it('returns 200 with the same version on a repeated publish of the current revision', async () => {
    const { adventureId } = await createPublishableDraft();
    const first = await publish(adventureId, 0).expect(201);
    await publish(adventureId, 0)
      .expect(200)
      .expect(first.body as PublishedVersion);
    expect(await prisma.adventureVersion.count({ where: { adventureId } })).toBe(1);
  });

  it('serializes concurrent publication of the same revision into one version', async () => {
    const { adventureId } = await createPublishableDraft();
    const responses = await Promise.all([publish(adventureId, 0), publish(adventureId, 0)]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 201]);
    expect(responses[0].body).toEqual(responses[1].body);
    expect(await prisma.adventureVersion.count({ where: { adventureId } })).toBe(1);
  });

  it('rejects stale requests after a metadata edit and publishes the new revision without changing version 1', async () => {
    const { adventureId } = await createPublishableDraft();
    await publish(adventureId, 0).expect(201);
    await http()
      .patch('/adventures/' + adventureId)
      .auth(owner.accessToken, { type: 'bearer' })
      .send({ title: 'The northern gate' })
      .expect(200);
    const conflict = await publish(adventureId, 0).expect(409);
    expect(conflict.body).toMatchObject({ code: 'REVISION_CONFLICT', message: 'Draft revision conflict' });
    const next = await publish(adventureId, 1).expect(201);
    expect(next.body).toMatchObject({ adventureId, version: 2, draftRevision: 1 });

    const versions = await prisma.adventureVersion.findMany({ where: { adventureId }, orderBy: { version: 'asc' } });
    expect(versions).toHaveLength(2);
    expect(versions[0].snapshot).toMatchObject({ title: metadata.title });
    expect(versions[1].snapshot).toMatchObject({ title: 'The northern gate' });
  });

  it('rejects an incomplete graph and leaves the draft unpublished', async () => {
    const adventureId = await createDraft();
    const response = await publish(adventureId, 0).expect(400);
    expect(response.body).toMatchObject({ code: 'ADVENTURE_GRAPH_INVALID', message: 'START scene is missing' });
    expect(await prisma.adventureVersion.count({ where: { adventureId } })).toBe(0);
    expect(await prisma.adventure.findUniqueOrThrow({ where: { id: adventureId } })).toMatchObject({ draftRevision: 0 });
  });

  it('rejects a valid draft whose regular scene has no publication description', async () => {
    const { adventureId } = await createPublishableDraft();
    await prisma.scene.create({ data: { adventureId, sceneType: 'SCENE', name: 'Forest', description: null } });
    const invalid = await publish(adventureId, 0).expect(400);
    expect(invalid.body).toMatchObject({
      code: 'INVALID_ADVENTURE_SNAPSHOT',
      message: expect.arrayContaining([
        expect.objectContaining({
          path: ['scenes', expect.any(Number), 'description'],
        }),
      ]),
    });
    expect(await prisma.adventureVersion.count({ where: { adventureId } })).toBe(0);
  });

  it('requires authentication and hides foreign and missing drafts', async () => {
    const { adventureId } = await createPublishableDraft();
    await http().post(publishUrl(adventureId)).send({ draftRevision: 0 }).expect(401);
    await publish(adventureId, 0, stranger).expect(404);
    await publish(randomUUID(), 0).expect(404);
    expect(await prisma.adventureVersion.count({ where: { adventureId } })).toBe(0);
  });

  it('rejects invalid UUIDs and malformed revisions', async () => {
    const { adventureId } = await createPublishableDraft();
    await publish('not-a-uuid', 0).expect(400);
    for (const body of [{}, { draftRevision: -1 }, { draftRevision: 0.5 }, { draftRevision: '0' }]) {
      await http().post(publishUrl(adventureId)).auth(owner.accessToken, { type: 'bearer' }).send(body).expect(400);
    }
    expect(await prisma.adventureVersion.count({ where: { adventureId } })).toBe(0);
  });
});
