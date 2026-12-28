import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ResourceNotFoundError } from '@api/common/errors/resource-not-found.error.js';
import { RevisionConflictError } from '@api/common/errors/revision-conflict.error.js';
import { InvalidAdventureSnapshotError } from '@api/adventures/publication/invalid-adventure-snapshot.error.js';
import { AdventureGraphError, GraphIntegrityError } from '@api/quest-runtime/errors/graph-integrity.error.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adventurePublicationSelect, publicAdventureVersionSelect, type AdventurePublicationData } from '@api/adventures/adventure.projection.js';
import { AdventurePublicationService } from '@api/adventures/publication/adventure-publication.service.js';
import { PrismaService } from '@api/database/prisma.service.js';

const ownerId = randomUUID();
const adventureId = randomUUID();
const startId = randomUUID();
const endId = randomUUID();
const draftRevision = 4;
const draft: AdventurePublicationData = {
  draftRevision,
  title: 'Moonlit gate',
  description: 'Reach the castle',
  scenes: [
    { id: startId, name: 'Gate', sceneType: 'START', description: null, coordinateX: 10, coordinateY: 0 },
    { id: endId, name: 'Castle', sceneType: 'END', description: null, coordinateX: 30, coordinateY: 20 },
  ],
  transitions: [{ id: randomUUID(), sourceSceneId: startId, targetSceneId: endId, description: null }],
};

function makeTransaction() {
  return {
    $queryRaw: vi.fn().mockResolvedValue([{ draftRevision }]),
    adventure: { findUnique: vi.fn().mockResolvedValue(draft) },
    adventureVersion: {
      findUnique: vi.fn().mockResolvedValue(null),
      aggregate: vi.fn().mockResolvedValue({ _max: { version: null } }),
      create: vi.fn(),
    },
  };
}

describe('AdventurePublicationService', () => {
  let module: TestingModule;
  let service: AdventurePublicationService;
  let tx: ReturnType<typeof makeTransaction>;

  beforeEach(async () => {
    tx = makeTransaction();
    const prisma = { $transaction: (work: (client: typeof tx) => Promise<unknown>) => work(tx) };
    module = await Test.createTestingModule({
      providers: [AdventurePublicationService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(AdventurePublicationService);
  });

  afterEach(async () => {
    await module.close();
  });

  it.each([
    { latest: null, expected: 1 },
    { latest: 6, expected: 7 },
  ])('publishes version $expected with a normalized snapshot when the latest version is $latest', async ({ latest, expected }) => {
    tx.adventureVersion.aggregate.mockResolvedValueOnce({ _max: { version: latest } });
    const version = { id: randomUUID(), adventureId, version: expected, draftRevision, publishedAt: new Date() };
    tx.adventureVersion.create.mockResolvedValueOnce(version);

    await expect(service.publishAdventure(ownerId, adventureId, draftRevision)).resolves.toEqual({ version, created: true });
    expect(tx.adventure.findUnique).toHaveBeenCalledWith({ where: { id: adventureId, ownerId }, select: adventurePublicationSelect });
    expect(tx.adventureVersion.aggregate).toHaveBeenCalledWith({ where: { adventureId }, _max: { version: true } });
    expect(tx.adventureVersion.create).toHaveBeenCalledOnce();
    expect(tx.adventureVersion.create).toHaveBeenCalledWith({
      data: {
        adventureId,
        draftRevision,
        title: draft.title,
        version: expected,
        snapshot: {
          schemaVersion: 1,
          title: draft.title,
          description: draft.description,
          scenes: [
            { id: startId, sceneType: 'START', name: 'Gate', description: null },
            { id: endId, sceneType: 'END', name: 'Castle', description: null },
          ],
          transitions: draft.transitions,
        },
      },
      select: publicAdventureVersionSelect,
    });
  });

  it('returns the already published version for the current revision without loading the graph', async () => {
    const version = { id: randomUUID(), adventureId, version: 3, draftRevision, publishedAt: new Date() };
    tx.adventureVersion.findUnique.mockResolvedValueOnce(version);

    await expect(service.publishAdventure(ownerId, adventureId, draftRevision)).resolves.toEqual({ version, created: false });
    expect(tx.adventureVersion.findUnique).toHaveBeenCalledWith({
      where: { adventureId_draftRevision: { adventureId, draftRevision } },
      select: publicAdventureVersionSelect,
    });
    expect(tx.adventure.findUnique).not.toHaveBeenCalled();
    expect(tx.adventureVersion.aggregate).not.toHaveBeenCalled();
    expect(tx.adventureVersion.create).not.toHaveBeenCalled();
  });

  it('rejects an absent or foreign adventure before loading its graph', async () => {
    tx.$queryRaw.mockResolvedValueOnce([]);
    await expect(service.publishAdventure(ownerId, adventureId, draftRevision)).rejects.toBeInstanceOf(ResourceNotFoundError);
    expect(tx.adventure.findUnique).not.toHaveBeenCalled();
    expect(tx.adventureVersion.create).not.toHaveBeenCalled();
  });

  it('rejects a stale revision before looking up or creating a version', async () => {
    await expect(service.publishAdventure(ownerId, adventureId, draftRevision - 1)).rejects.toBeInstanceOf(RevisionConflictError);
    expect(tx.adventureVersion.findUnique).not.toHaveBeenCalled();
    expect(tx.adventureVersion.create).not.toHaveBeenCalled();
  });

  it.each([
    { label: 'snapshot schema', patch: { title: '   ' }, errorType: InvalidAdventureSnapshotError },
    { label: 'graph without an END', patch: { scenes: [draft.scenes[0]], transitions: [] }, errorType: AdventureGraphError },
  ])('reports an invalid $label as a domain error without creating a version', async ({ patch, errorType }) => {
    tx.adventure.findUnique.mockResolvedValueOnce({ ...draft, ...patch });
    await expect(service.publishAdventure(ownerId, adventureId, draftRevision)).rejects.toBeInstanceOf(errorType);
    expect(tx.adventureVersion.create).not.toHaveBeenCalled();
  });

  it('propagates a graph integrity violation without creating a version', async () => {
    const missingSceneId = randomUUID();
    tx.adventure.findUnique.mockResolvedValueOnce({
      ...draft,
      transitions: [{ ...draft.transitions[0], targetSceneId: missingSceneId }],
    });

    const publication = service.publishAdventure(ownerId, adventureId, draftRevision);
    await expect(publication).rejects.toThrow(GraphIntegrityError);
    await expect(publication).rejects.toThrow(`Target scene not found: ${missingSceneId}`);
    expect(tx.adventureVersion.create).not.toHaveBeenCalled();
  });

  it('propagates a Zod error from another step of the transaction without wrapping it', async () => {
    const validation = z.object({ version: z.number() }).safeParse({ version: 'invalid' });
    if (validation.success) throw new Error('Expected fixture validation to fail');
    tx.adventureVersion.aggregate.mockRejectedValueOnce(validation.error);

    await expect(service.publishAdventure(ownerId, adventureId, draftRevision)).rejects.toBe(validation.error);
    expect(tx.adventureVersion.create).not.toHaveBeenCalled();
  });

  it('propagates an unexpected storage error', async () => {
    const error = new Error('Storage unavailable');
    tx.adventureVersion.create.mockRejectedValueOnce(error);
    await expect(service.publishAdventure(ownerId, adventureId, draftRevision)).rejects.toBe(error);
  });
});
