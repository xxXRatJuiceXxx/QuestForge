import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@api/database/prisma.service.js';
import { type AdventureSnapshot, adventureSnapshotSchema } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';
import { advanceScene, getStartScene } from '@api/quest-runtime/engine/adventure-engine.js';
import { playthroughListItemSelect, playthroughWithSnapshotSelect, publicPlaythroughSelect } from '@api/playthroughs/playthrough.projection.js';
import { mapPlaythroughState, type PlaythroughState } from '@api/playthroughs/playthrough.mapper.js';
import { InvalidTransitionError, PlaythroughCompletedError } from '@api/quest-runtime/errors/adventure-engine.error.js';
import type { AdvanceSceneResult } from '@api/quest-runtime/engine/adventure-engine.types.js';

@Injectable()
export class PlaythroughsService {
  constructor(private readonly prisma: PrismaService) {}

  public async createPlaythrough(userId: string, adventureVersionId: string): Promise<PlaythroughState> {
    const adventureVersion = await this.prisma.adventureVersion.findUnique({
      where: { id: adventureVersionId },
      select: { snapshot: true },
    });
    if (!adventureVersion) throw new NotFoundException('Adventure version not found');
    const snapshot = adventureSnapshotSchema.parse(adventureVersion.snapshot);
    const startScene = getStartScene(snapshot);
    const playthrough = await this.prisma.playthrough.create({ data: { adventureVersionId, userId, currentSceneId: startScene.id }, select: publicPlaythroughSelect });
    return mapPlaythroughState(playthrough, snapshot);
  }

  public async getPlaythrough(userId: string, playthroughId: string): Promise<PlaythroughState> {
    const { playthrough, snapshot } = await this.findPlaythroughWithSnapshot(userId, playthroughId);
    return mapPlaythroughState(playthrough, snapshot);
  }

  public async advancePlaythrough(userId: string, playthroughId: string, transitionId: string, revision: number): Promise<PlaythroughState> {
    const { playthrough, snapshot } = await this.findPlaythroughWithSnapshot(userId, playthroughId);
    if (playthrough.status === 'COMPLETED') throw new ConflictException('Playthrough is completed');
    if (playthrough.revision !== revision) throw new ConflictException('Playthrough revision conflict');
    const advanceSceneResult = this.resolveTransition(snapshot, playthrough.currentSceneId, transitionId);
    const [updatedPlaythrough] = await this.prisma.playthrough.updateManyAndReturn({
      where: { id: playthroughId, userId, revision, status: 'IN_PROGRESS' },
      data: {
        currentSceneId: advanceSceneResult.scene.id,
        revision: { increment: 1 },
        status: advanceSceneResult.isCompleted ? 'COMPLETED' : 'IN_PROGRESS',
        completedAt: advanceSceneResult.isCompleted ? new Date() : null,
      },
      select: publicPlaythroughSelect,
    });
    if (!updatedPlaythrough) throw new ConflictException('Playthrough state conflict');
    return mapPlaythroughState(updatedPlaythrough, snapshot);
  }

  public async getMyPlaythroughs(userId: string) {
    return this.prisma.playthrough.findMany({ where: { userId }, select: playthroughListItemSelect, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }] });
  }

  private async findPlaythroughWithSnapshot(userId: string, playthroughId: string) {
    const result = await this.prisma.playthrough.findUnique({ where: { id: playthroughId, userId }, select: playthroughWithSnapshotSelect });
    if (!result) throw new NotFoundException('Playthrough not found');
    const { adventureVersion, ...playthrough } = result;
    const snapshot = adventureSnapshotSchema.parse(adventureVersion.snapshot);
    return { playthrough, snapshot };
  }

  private resolveTransition(snapshot: AdventureSnapshot, currentSceneId: string, transitionId: string): AdvanceSceneResult {
    try {
      return advanceScene(snapshot, currentSceneId, transitionId);
    } catch (error: unknown) {
      if (error instanceof InvalidTransitionError) throw new BadRequestException(error.message);
      if (error instanceof PlaythroughCompletedError) throw new ConflictException(error.message);
      throw error;
    }
  }
}
