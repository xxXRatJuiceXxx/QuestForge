import { Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '@api/common/errors/resource-not-found.error.js';
import { RevisionConflictError } from '@api/common/errors/revision-conflict.error.js';
import { GraphIntegrityError } from '@api/quest-runtime/errors/graph-integrity.error.js';
import type { AdventureDraft } from '@api/adventures/schemas/adventure-draft.schema.js';
import { PrismaService } from '@api/database/prisma.service.js';
import { adventureDraftSelect } from '@api/adventures/adventure.projection.js';
import { Prisma } from '@api/generated/prisma/client.js';
import { calculateSceneDiff, calculateTransitionDiff, hasChanges } from '@api/adventures/draft/adventure-draft.diff.js';
import { validateGraphIntegrity } from '@api/quest-runtime/validators/graph-integrity.validator.js';

@Injectable()
export class AdventureDraftService {
  constructor(private readonly prisma: PrismaService) {}

  async findAdventureById(userId: string, adventureId: string, db: Prisma.TransactionClient = this.prisma): Promise<AdventureDraft> {
    const draft = await db.adventure.findUnique({
      where: { id: adventureId, ownerId: userId },
      select: adventureDraftSelect,
    });

    if (!draft) throw new ResourceNotFoundError('Adventure not found');

    return draft;
  }

  async saveDraft(userId: string, adventureId: string, draft: AdventureDraft): Promise<AdventureDraft> {
    return this.prisma
      .$transaction(async (tx) => {
        const existingDraft = await this.findAdventureById(userId, adventureId, tx);
        if (existingDraft.draftRevision !== draft.draftRevision) {
          throw new RevisionConflictError('Draft revision conflict');
        }
        validateGraphIntegrity(draft.scenes, draft.transitions);

        const sceneDiff = calculateSceneDiff(existingDraft.scenes, draft.scenes);
        const transitionDiff = calculateTransitionDiff(existingDraft.transitions, draft.transitions);
        if (!hasChanges(sceneDiff) && !hasChanges(transitionDiff)) {
          // Prisma can load relations in separate queries. Recheck the revision before returning the graph.
          const currentRevision = await this.findDraftRevision(tx, userId, adventureId);
          if (currentRevision !== draft.draftRevision) throw new RevisionConflictError('Draft revision conflict');
          return existingDraft;
        }

        await this.incrementDraftRevision(tx, userId, adventureId, draft.draftRevision);
        if (transitionDiff.toDelete.length > 0) {
          await tx.transition.deleteMany({ where: { adventureId, id: { in: transitionDiff.toDelete } } });
        }
        await this.releaseStartScene(tx, adventureId, existingDraft, draft);
        await this.saveScenes(tx, adventureId, sceneDiff);
        await this.updateTransitions(tx, adventureId, transitionDiff.toUpdate);
        if (sceneDiff.toDelete.length > 0) {
          await tx.scene.deleteMany({ where: { adventureId, id: { in: sceneDiff.toDelete } } });
        }
        if (transitionDiff.toCreate.length > 0) {
          await tx.transition.createMany({
            data: transitionDiff.toCreate.map((transition) => ({ ...transition, adventureId })),
          });
        }
        return this.findAdventureById(userId, adventureId, tx);
      })
      .catch((error: unknown) => {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new GraphIntegrityError('Scene or transition ID is already in use', { cause: error });
        }
        throw error;
      });
  }

  private async findDraftRevision(tx: Prisma.TransactionClient, userId: string, adventureId: string): Promise<number> {
    const draft = await tx.adventure.findUnique({
      where: { id: adventureId, ownerId: userId },
      select: { draftRevision: true },
    });
    if (!draft) throw new ResourceNotFoundError('Adventure not found');
    return draft.draftRevision;
  }

  private async incrementDraftRevision(tx: Prisma.TransactionClient, userId: string, adventureId: string, draftRevision: number): Promise<void> {
    const { count } = await tx.adventure.updateMany({
      where: { id: adventureId, ownerId: userId, draftRevision },
      data: { draftRevision: { increment: 1 } },
    });
    if (count === 0) {
      await this.findDraftRevision(tx, userId, adventureId);
      throw new RevisionConflictError('Draft revision conflict');
    }
  }

  private async releaseStartScene(tx: Prisma.TransactionClient, adventureId: string, existingDraft: AdventureDraft, incomingDraft: AdventureDraft): Promise<void> {
    const previousStartScene = existingDraft.scenes.find((scene) => scene.sceneType === 'START');
    const nextStartScene = incomingDraft.scenes.find((scene) => scene.sceneType === 'START');
    if (!previousStartScene || previousStartScene.id === nextStartScene?.id) return;
    await tx.scene.update({ where: { id: previousStartScene.id, adventureId }, data: { sceneType: 'SCENE' } });
  }

  private async saveScenes(tx: Prisma.TransactionClient, adventureId: string, sceneDiff: ReturnType<typeof calculateSceneDiff>): Promise<void> {
    if (sceneDiff.toCreate.length > 0) {
      await tx.scene.createMany({ data: sceneDiff.toCreate.map((scene) => ({ ...scene, adventureId })) });
    }
    for (const { id, ...data } of sceneDiff.toUpdate) {
      await tx.scene.update({ where: { id, adventureId }, data });
    }
  }

  private async updateTransitions(tx: Prisma.TransactionClient, adventureId: string, transitions: AdventureDraft['transitions']): Promise<void> {
    for (const { id, ...data } of transitions) {
      await tx.transition.update({ where: { id, adventureId }, data });
    }
  }
}
