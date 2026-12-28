import { randomUUID } from 'node:crypto';
import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '@api/app.module.js';
import { PrismaService } from '@api/database/prisma.service.js';
import type { AdventureDraft, DraftScene, DraftTransition } from '@api/adventures/schemas/adventure-draft.schema.js';

type Actor = { id: string; accessToken: string };
const password = 'QuestForgePassword123';
const emptyDraft: AdventureDraft = { draftRevision: 0, scenes: [], transitions: [] };

function scene(sceneType: DraftScene['sceneType']): DraftScene {
  return { id: randomUUID(), sceneType, name: sceneType, description: null, coordinateX: 0, coordinateY: 0 };
}

function transition(from: DraftScene, to: DraftScene): DraftTransition {
  return { id: randomUUID(), sourceSceneId: from.id, targetSceneId: to.id, description: null };
}

function linearDraft(): AdventureDraft {
  const start = scene('START');
  const end = scene('END');
  return { draftRevision: 0, scenes: [start, end], transitions: [transition(start, end)] };
}

function sortedDraft({ scenes, transitions, draftRevision }: AdventureDraft): AdventureDraft {
  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
  return { draftRevision, scenes: [...scenes].sort(byId), transitions: [...transitions].sort(byId) };
}

describe('Adventure drafts (e2e)', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService;
  let owner: Actor;
  let other: Actor;
  let adventureId: string;
  const actorIds: string[] = [];

  function http() {
    if (!app) throw new Error('Application did not start');
    return request(app.getHttpServer());
  }

  function draftUrl(id = adventureId) {
    return '/adventures/' + id + '/draft';
  }

  function getDraft(actor = owner, id = adventureId) {
    return http().get(draftUrl(id)).auth(actor.accessToken, { type: 'bearer' });
  }

  function putDraft(draft: AdventureDraft, actor = owner, id = adventureId) {
    return http().put(draftUrl(id)).auth(actor.accessToken, { type: 'bearer' }).send(draft);
  }

  async function createActor(passwordHash: string): Promise<Actor> {
    const email = randomUUID() + '@example.test';
    const { id } = await prisma.user.create({ data: { email, passwordHash, displayName: 'Quest author' } });
    actorIds.push(id);
    const response = await http().post('/auth/signIn').set('Origin', process.env.WEB_ORIGIN!).send({ email, password }).expect(201);
    return { id, accessToken: (response.body as { accessToken: string }).accessToken };
  }

  async function createAdventure(actor = owner) {
    return prisma.adventure.create({ data: { ownerId: actor.id, title: 'The quest', description: 'Find the path' } });
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new StandardSchemaValidationPipe({ transform: true }));
    await app.init();
    prisma = app.get(PrismaService);

    const [row] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;
    if (row?.database !== 'questforge_test') throw new Error('Adventure draft e2e requires questforge_test');

    const passwordHash = await new PasswordHasher().hash(password);
    owner = await createActor(passwordHash);
    other = await createActor(passwordHash);
  });

  beforeEach(async () => {
    adventureId = (await createAdventure()).id;
  });

  afterAll(async () => {
    try {
      if (actorIds.length > 0) {
        await prisma.adventure.deleteMany({ where: { ownerId: { in: actorIds } } });
        await prisma.user.deleteMany({ where: { id: { in: actorIds } } });
      }
    } finally {
      await app?.close();
    }
  });

  it('reads an empty draft and persists an authored graph', async () => {
    await getDraft().expect(200).expect(emptyDraft);
    const draft = linearDraft();
    const saved = await putDraft(draft).expect(200);
    const expected = sortedDraft({ ...draft, draftRevision: 1 });
    expect(sortedDraft(saved.body as AdventureDraft)).toEqual(expected);
    expect(sortedDraft((await getDraft().expect(200)).body as AdventureDraft)).toEqual(expected);
  });

  it('replaces START, rewires a retained edge and removes obsolete scenes and edges', async () => {
    const oldStart = scene('START');
    const middle = scene('SCENE');
    const end = scene('END');
    const retained = transition(oldStart, middle);
    const obsolete = transition(middle, end);
    await putDraft({ draftRevision: 0, scenes: [oldStart, middle, end], transitions: [retained, obsolete] }).expect(200);

    const extra = scene('SCENE');
    const updated: AdventureDraft = {
      draftRevision: 1,
      scenes: [{ ...middle, sceneType: 'START', coordinateX: 50 }, extra, end],
      transitions: [{ ...retained, sourceSceneId: middle.id, targetSceneId: extra.id }, transition(extra, end)],
    };
    const saved = await putDraft(updated).expect(200);
    expect(sortedDraft(saved.body as AdventureDraft)).toEqual(sortedDraft({ ...updated, draftRevision: 2 }));
    expect(await prisma.scene.findUnique({ where: { id: oldStart.id } })).toBeNull();
    expect(await prisma.transition.findUnique({ where: { id: obsolete.id } })).toBeNull();
  });

  it('preserves revision and timestamp when saving the same graph in a different order', async () => {
    await putDraft(emptyDraft).expect(200).expect(emptyDraft);
    const draft = linearDraft();
    await putDraft(draft).expect(200);
    const before = await prisma.adventure.findUniqueOrThrow({ where: { id: adventureId } });
    const reordered = { ...draft, draftRevision: 1, scenes: [...draft.scenes].reverse() };
    const saved = await putDraft(reordered).expect(200);
    expect(sortedDraft(saved.body as AdventureDraft)).toEqual(sortedDraft(reordered));
    expect(await prisma.adventure.findUniqueOrThrow({ where: { id: adventureId } })).toEqual(before);
  });

  it('rejects a stale revision even when the submitted graph matches the stored graph', async () => {
    const draft = linearDraft();
    await putDraft(draft).expect(200);
    const conflict = await putDraft(draft).expect(409);
    expect(conflict.body).toEqual({ statusCode: 409, code: 'REVISION_CONFLICT', error: 'Conflict', message: 'Draft revision conflict' });
    const stored = await getDraft().expect(200);
    expect(sortedDraft(stored.body as AdventureDraft)).toEqual(sortedDraft({ ...draft, draftRevision: 1 }));
  });

  it('lets exactly one of two concurrent changes with the same revision succeed', async () => {
    const results = await Promise.all([putDraft(linearDraft()), putDraft(linearDraft())]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    const winner = results.find(({ status }) => status === 200);
    const stored = await getDraft().expect(200);
    expect((stored.body as AdventureDraft).draftRevision).toBe(1);
    expect(sortedDraft(stored.body as AdventureDraft)).toEqual(sortedDraft(winner!.body as AdventureDraft));
  });

  it('normalizes UUID case in scenes, transitions and references before comparing and saving', async () => {
    const draft = linearDraft();
    const uppercase: AdventureDraft = {
      ...draft,
      scenes: draft.scenes.map((item) => ({ ...item, id: item.id.toUpperCase() })),
      transitions: draft.transitions.map((item) => ({ ...item, id: item.id.toUpperCase(), targetSceneId: item.targetSceneId.toUpperCase() })),
    };

    const expected = sortedDraft({ ...draft, draftRevision: 1 });
    expect(sortedDraft((await putDraft(uppercase).expect(200)).body as AdventureDraft)).toEqual(expected);
    const saved = await putDraft({ ...uppercase, draftRevision: 1 }).expect(200);
    expect(sortedDraft(saved.body as AdventureDraft)).toEqual(expected);
  });

  it('rejects scene and transition IDs duplicated in different UUID cases', async () => {
    const draft = linearDraft();
    const [first, second] = draft.scenes;
    const [edge] = draft.transitions;
    const firstId = 'a0b00000-1000-4000-8000-000000000001';
    const edgeId = 'a0b00000-1000-4000-8000-000000000002';
    await putDraft({
      ...draft,
      scenes: [
        { ...first, id: firstId },
        { ...second, id: firstId.toUpperCase() },
      ],
      transitions: [],
    }).expect(400);
    await putDraft({
      ...draft,
      transitions: [
        { ...edge, id: edgeId },
        { ...edge, id: edgeId.toUpperCase() },
      ],
    }).expect(400);
    await getDraft().expect(200).expect(emptyDraft);
  });

  it('rejects invalid input and a dangling edge without changing the saved draft', async () => {
    const draft = linearDraft();
    await putDraft(draft).expect(200);
    await http()
      .put(draftUrl())
      .auth(owner.accessToken, { type: 'bearer' })
      .send({ ...draft, draftRevision: -1 })
      .expect(400);
    const invalid = await putDraft({ draftRevision: 1, scenes: [draft.scenes[0]], transitions: draft.transitions }).expect(400);
    expect(invalid.body).toMatchObject({ code: 'GRAPH_INTEGRITY_VIOLATION' });
    const stored = await getDraft().expect(200);
    expect(sortedDraft(stored.body as AdventureDraft)).toEqual(sortedDraft({ ...draft, draftRevision: 1 }));
  });

  it('rolls back revision and graph changes when an edge ID already belongs to another adventure', async () => {
    const foreign = await createAdventure(other);
    const foreignDraft = linearDraft();
    await putDraft(foreignDraft, other, foreign.id).expect(200);
    const ownDraft = linearDraft();
    await putDraft(ownDraft).expect(200);

    const replacement = linearDraft();
    replacement.transitions[0].id = foreignDraft.transitions[0].id;
    await putDraft({ ...replacement, draftRevision: 1 }).expect(400);

    const stored = await getDraft().expect(200);
    expect(sortedDraft(stored.body as AdventureDraft)).toEqual(sortedDraft({ ...ownDraft, draftRevision: 1 }));
    const foreignStored = await getDraft(other, foreign.id).expect(200);
    expect(sortedDraft(foreignStored.body as AdventureDraft)).toEqual(sortedDraft({ ...foreignDraft, draftRevision: 1 }));
  });

  it('requires authentication and hides foreign or missing drafts', async () => {
    await http().get(draftUrl()).expect(401);
    await http().put(draftUrl()).send(emptyDraft).expect(401);
    await getDraft(other).expect(404);
    await putDraft(linearDraft(), other).expect(404);
    await putDraft(linearDraft(), owner, randomUUID()).expect(404);
    await getDraft().expect(200).expect(emptyDraft);
  });

  it('increments the draft revision once for a metadata PATCH and rejects an older PUT', async () => {
    const patch = { title: 'A new title', description: 'A new description' };
    const response = await http()
      .patch('/adventures/' + adventureId)
      .auth(owner.accessToken, { type: 'bearer' })
      .send(patch)
      .expect(200);
    expect(response.body).toMatchObject(patch);
    expect(response.body).not.toHaveProperty('draftRevision');
    await getDraft()
      .expect(200)
      .expect({ ...emptyDraft, draftRevision: 1 });
    await putDraft(emptyDraft).expect(409);

    await http()
      .patch('/adventures/' + adventureId)
      .auth(owner.accessToken, { type: 'bearer' })
      .send(patch)
      .expect(200);
    await getDraft()
      .expect(200)
      .expect({ ...emptyDraft, draftRevision: 1 });
  });
});
