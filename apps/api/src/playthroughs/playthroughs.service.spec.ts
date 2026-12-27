import { randomUUID } from 'node:crypto';
import { ResourceNotFoundError } from '@api/common/errors/resource-not-found.error.js';
import { RevisionConflictError } from '@api/common/errors/revision-conflict.error.js';
import { AdventureStateError, InvalidTransitionError, PlaythroughCompletedError } from '@api/quest-runtime/errors/adventure-engine.error.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '@api/database/prisma.service.js';
import { playthroughListItemSelect, playthroughWithSnapshotSelect, publicPlaythroughSelect, type PublicPlaythrough } from '@api/playthroughs/playthrough.projection.js';
import { PlaythroughsService } from '@api/playthroughs/playthroughs.service.js';
import type { AdventureSnapshot } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';

const userId = randomUUID();
const start = { id: randomUUID(), sceneType: 'START', name: 'Gate', description: null } as const;
const end = { id: randomUUID(), sceneType: 'END', name: 'Castle', description: null } as const;
const transition = { id: randomUUID(), sourceSceneId: start.id, targetSceneId: end.id, description: 'Enter the castle' };
const snapshot: AdventureSnapshot = {
  schemaVersion: 1,
  title: 'The northern gate',
  description: 'Reach the castle',
  scenes: [end, start],
  transitions: [transition],
};
const playthrough: PublicPlaythrough = {
  id: randomUUID(),
  adventureVersionId: randomUUID(),
  currentSceneId: start.id,
  revision: 0,
  status: 'IN_PROGRESS',
  startedAt: new Date('2026-01-01T10:00:00Z'),
  updatedAt: new Date('2026-01-01T10:00:00Z'),
  completedAt: null,
};

function makePrismaMock() {
  return {
    adventureVersion: { findUnique: vi.fn().mockResolvedValue({ snapshot }) },
    playthrough: {
      create: vi.fn().mockResolvedValue(playthrough),
      findUnique: vi.fn().mockResolvedValue({ ...playthrough, adventureVersion: { snapshot } }),
      updateManyAndReturn: vi.fn().mockResolvedValue([]),
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
}

describe('PlaythroughsService', () => {
  let module: TestingModule;
  let service: PlaythroughsService;
  let prisma: ReturnType<typeof makePrismaMock>;

  beforeEach(async () => {
    prisma = makePrismaMock();
    module = await Test.createTestingModule({
      providers: [PlaythroughsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(PlaythroughsService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('loads only the published snapshot and creates a playthrough at START for the caller', async () => {
    const { adventureVersionId } = playthrough;
    await expect(service.createPlaythrough(userId, adventureVersionId)).resolves.toMatchObject({
      id: playthrough.id,
      currentScene: start,
      availableTransitions: [{ id: transition.id, description: transition.description }],
    });
    expect(prisma.adventureVersion.findUnique).toHaveBeenCalledWith({ where: { id: adventureVersionId }, select: { snapshot: true } });
    expect(prisma.playthrough.create).toHaveBeenCalledWith({
      data: { userId, adventureVersionId, currentSceneId: start.id },
      select: publicPlaythroughSelect,
    });
  });

  it('returns 404 for an unknown published version without creating a playthrough', async () => {
    prisma.adventureVersion.findUnique.mockResolvedValueOnce(null);
    await expect(service.createPlaythrough(userId, playthrough.adventureVersionId)).rejects.toBeInstanceOf(ResourceNotFoundError);
    expect(prisma.playthrough.create).not.toHaveBeenCalled();
  });

  it('treats an invalid stored snapshot as an adventure state error and creates nothing', async () => {
    prisma.adventureVersion.findUnique.mockResolvedValueOnce({ snapshot: { schemaVersion: 999 } });
    await expect(service.createPlaythrough(userId, playthrough.adventureVersionId)).rejects.toBeInstanceOf(AdventureStateError);
    expect(prisma.playthrough.create).not.toHaveBeenCalled();
  });

  it('scopes detail reads to the caller before returning 404', async () => {
    prisma.playthrough.findUnique.mockResolvedValueOnce(null);
    await expect(service.getPlaythrough(userId, playthrough.id)).rejects.toBeInstanceOf(ResourceNotFoundError);
    expect(prisma.playthrough.findUnique).toHaveBeenCalledWith({ where: { id: playthrough.id, userId }, select: playthroughWithSnapshotSelect });
  });

  it('writes completion and increments the revision in the same conditional update', async () => {
    const completedAt = new Date('2026-01-01T10:02:00Z');
    prisma.playthrough.updateManyAndReturn.mockResolvedValueOnce([{ ...playthrough, currentSceneId: end.id, status: 'COMPLETED', revision: 1, completedAt }]);

    await expect(service.advancePlaythrough(userId, playthrough.id, transition.id, 0)).resolves.toMatchObject({
      currentScene: end,
      status: 'COMPLETED',
      revision: 1,
      completedAt,
      availableTransitions: [],
    });
    expect(prisma.playthrough.updateManyAndReturn).toHaveBeenCalledWith({
      where: { id: playthrough.id, userId, revision: 0, status: 'IN_PROGRESS' },
      data: { currentSceneId: end.id, status: 'COMPLETED', revision: { increment: 1 }, completedAt: expect.any(Date) },
      select: publicPlaythroughSelect,
    });
  });

  it('reports a lost conditional update as a conflict even when the initial revision matched', async () => {
    await expect(service.advancePlaythrough(userId, playthrough.id, transition.id, 0)).rejects.toMatchObject({
      name: 'RevisionConflictError',
      message: 'Playthrough state conflict',
    });
    expect(prisma.playthrough.updateManyAndReturn).toHaveBeenCalledOnce();
  });

  it.each([
    { label: 'a stale revision', revision: 1, status: 'IN_PROGRESS', errorType: RevisionConflictError },
    { label: 'a completed playthrough', revision: 0, status: 'COMPLETED', errorType: PlaythroughCompletedError },
  ] as const)('rejects $label before writing', async ({ status, revision, errorType }) => {
    prisma.playthrough.findUnique.mockResolvedValueOnce({ ...playthrough, status, adventureVersion: { snapshot } });
    await expect(service.advancePlaythrough(userId, playthrough.id, transition.id, revision)).rejects.toBeInstanceOf(errorType);
    expect(prisma.playthrough.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('propagates an invalid transition from the engine without writing', async () => {
    await expect(service.advancePlaythrough(userId, playthrough.id, randomUUID(), 0)).rejects.toBeInstanceOf(InvalidTransitionError);
    expect(prisma.playthrough.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('reports a completed playthrough when the current scene is END even if the stored status is IN_PROGRESS', async () => {
    prisma.playthrough.findUnique.mockResolvedValueOnce({ ...playthrough, currentSceneId: end.id, adventureVersion: { snapshot } });
    await expect(service.advancePlaythrough(userId, playthrough.id, transition.id, 0)).rejects.toBeInstanceOf(PlaythroughCompletedError);
    expect(prisma.playthrough.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('lists only the caller’s playthroughs with a stable order for equal timestamps', async () => {
    await expect(service.getMyPlaythroughs(userId)).resolves.toEqual([]);
    expect(prisma.playthrough.findMany).toHaveBeenCalledWith({
      where: { userId },
      select: playthroughListItemSelect,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    });
  });
});
