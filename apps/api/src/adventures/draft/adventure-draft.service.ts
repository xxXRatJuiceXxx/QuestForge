import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { AdventureDraft } from '@api/adventures/schemas/adventure-draft.schema.js';
import { PrismaService } from '@api/database/prisma.service.js';
import { adventureDraftSelect } from '@api/adventures/adventure.projection.js';
import type { Prisma } from '@api/generated/prisma/client.js';
import { calculateSceneDiff, calculateTransitionDiff } from '@api/adventures/draft/adventure-draft.diff.js';
import { validateGraphIntegrity } from '@api/quest-runtime/validators/graph-integrity.validator.js';
import { GraphIntegrityError } from '@api/quest-runtime/errors/graph-integrity.error.js';

@Injectable()
export class AdventureDraftService {
  constructor(private readonly prisma: PrismaService) {}

  async findAdventureById(userId: string, adventureId: string, db: Prisma.TransactionClient = this.prisma): Promise<AdventureDraft> {
    const draft = await db.adventure.findUnique({
      where: { id: adventureId, ownerId: userId },
      select: adventureDraftSelect,
    });

    if (!draft) throw new NotFoundException('Adventure not found');

    return draft;
  }

  async saveDraft(userId: string, adventureId: string, draft: AdventureDraft): Promise<AdventureDraft> {
    try {
      validateGraphIntegrity(draft.scenes, draft.transitions);
    } catch (error) {
      if (error instanceof GraphIntegrityError) throw new BadRequestException(error.message);
      throw error;
    }
    return this.prisma.$transaction(async (tx) => {
      await this.incrementDraftRevision(tx, userId, adventureId, draft.draftRevision);
      const existingDraft = await this.findAdventureById(userId, adventureId, tx);
      const sceneDiff = calculateSceneDiff(existingDraft.scenes, draft.scenes);
      const transitionDiff = calculateTransitionDiff(existingDraft.transitions, draft.transitions);
      if (transitionDiff.toDelete.length > 0) await tx.transition.deleteMany({ where: { adventureId, id: { in: transitionDiff.toDelete } } });
      await this.releaseStartScene(tx, adventureId, existingDraft, draft);
      await this.saveScenes(tx, adventureId, sceneDiff);
      await this.updateTransitions(tx, adventureId, transitionDiff.toUpdate);
      if (sceneDiff.toDelete.length > 0) await tx.scene.deleteMany({ where: { adventureId, id: { in: sceneDiff.toDelete } } });
      if (transitionDiff.toCreate.length > 0) {
        await tx.transition.createMany({
          data: transitionDiff.toCreate.map((transition) => ({
            ...transition,
            adventureId,
          })),
        });
      }
      return this.findAdventureById(userId, adventureId, tx);
    });
  }

  private async incrementDraftRevision(tx: Prisma.TransactionClient, userId: string, adventureId: string, draftRevision: number): Promise<void> {
    const { count } = await tx.adventure.updateMany({ where: { id: adventureId, ownerId: userId, draftRevision }, data: { draftRevision: { increment: 1 } } });
    if (count === 0) {
      await this.findAdventureById(userId, adventureId, tx);
      throw new ConflictException('Draft revision conflict');
    }
  }

  private async releaseStartScene(tx: Prisma.TransactionClient, adventureId: string, existingDraft: AdventureDraft, incomingDraft: AdventureDraft): Promise<void> {
    const previousStartScene = existingDraft.scenes.find((scene) => scene.sceneType === 'START');
    const nextStartScene = incomingDraft.scenes.find((scene) => scene.sceneType === 'START');
    if (!previousStartScene || previousStartScene.id === nextStartScene?.id) return;
    await tx.scene.update({ where: { id: previousStartScene.id, adventureId }, data: { sceneType: 'SCENE' } });
  }

  private async saveScenes(tx: Prisma.TransactionClient, adventureId: string, sceneDiff: ReturnType<typeof calculateSceneDiff>): Promise<void> {
    if (sceneDiff.toCreate.length > 0) await tx.scene.createMany({ data: sceneDiff.toCreate.map((scene) => ({ ...scene, adventureId })) });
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
