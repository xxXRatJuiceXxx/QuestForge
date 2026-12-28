import { randomUUID } from 'node:crypto';
import { Test, type TestingModule } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdventureDraftService } from '@api/adventures/draft/adventure-draft.service.js';
import type { AdventureDraft } from '@api/adventures/schemas/adventure-draft.schema.js';
import { ResourceNotFoundError } from '@api/common/errors/resource-not-found.error.js';
import { RevisionConflictError } from '@api/common/errors/revision-conflict.error.js';
import { PrismaService } from '@api/database/prisma.service.js';
import { Prisma } from '@api/generated/prisma/client.js';
import { GraphIntegrityError } from '@api/quest-runtime/errors/graph-integrity.error.js';

const userId = randomUUID();
const adventureId = randomUUID();
const draft: AdventureDraft = { draftRevision: 4, scenes: [], transitions: [] };

function makeTransaction() {
  return { adventure: { findUnique: vi.fn().mockResolvedValue(draft), updateMany: vi.fn() } };
}

describe('AdventureDraftService domain errors', () => {
  let module: TestingModule;
  let service: AdventureDraftService;
  let tx: ReturnType<typeof makeTransaction>;
  const transaction = vi.fn<(work: (client: ReturnType<typeof makeTransaction>) => Promise<unknown>) => Promise<unknown>>();

  beforeEach(async () => {
    tx = makeTransaction();
    transaction.mockReset().mockImplementation((work) => work(tx));
    module = await Test.createTestingModule({
      providers: [AdventureDraftService, { provide: PrismaService, useValue: { $transaction: transaction } }],
    }).compile();
    service = module.get(AdventureDraftService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('rejects missing or foreign drafts without writing', async () => {
    tx.adventure.findUnique.mockResolvedValueOnce(null);
    await expect(service.saveDraft(userId, adventureId, draft)).rejects.toBeInstanceOf(ResourceNotFoundError);
    expect(tx.adventure.updateMany).not.toHaveBeenCalled();
  });

  it('reports a revision conflict if the graph is unchanged but the revision changed while reading', async () => {
    tx.adventure.findUnique.mockResolvedValueOnce(draft).mockResolvedValueOnce({ draftRevision: 5 });
    await expect(service.saveDraft(userId, adventureId, draft)).rejects.toBeInstanceOf(RevisionConflictError);
    expect(tx.adventure.updateMany).not.toHaveBeenCalled();
  });

  it('propagates graph integrity errors before persisting a draft', async () => {
    const transition = { id: randomUUID(), sourceSceneId: randomUUID(), targetSceneId: randomUUID(), description: null };
    await expect(service.saveDraft(userId, adventureId, { ...draft, transitions: [transition] })).rejects.toBeInstanceOf(GraphIntegrityError);
    expect(tx.adventure.updateMany).not.toHaveBeenCalled();
  });

  it('translates a PostgreSQL-backed unique conflict into a graph integrity error', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('Duplicate transition ID', { code: 'P2002', clientVersion: Prisma.prismaVersion.client });
    transaction.mockRejectedValueOnce(error);
    await expect(service.saveDraft(userId, adventureId, draft)).rejects.toMatchObject({
      name: 'GraphIntegrityError',
      code: 'GRAPH_INTEGRITY_VIOLATION',
      cause: error,
    });
  });
});
