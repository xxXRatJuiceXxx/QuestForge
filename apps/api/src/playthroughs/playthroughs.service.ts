import { Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '@api/common/errors/resource-not-found.error.js';
import { RevisionConflictError } from '@api/common/errors/revision-conflict.error.js';
import { AdventureStateError, PlaythroughCompletedError } from '@api/quest-runtime/errors/adventure-engine.error.js';
import { PrismaService } from '@api/database/prisma.service.js';
import { adventureSnapshotSchema } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';
import { advanceScene, getStartScene } from '@api/quest-runtime/engine/adventure-engine.js';
import { playthroughListItemSelect, playthroughWithSnapshotSelect, publicPlaythroughSelect } from '@api/playthroughs/playthrough.projection.js';
import { mapPlaythroughState, type PlaythroughState } from '@api/playthroughs/playthrough.mapper.js';

@Injectable()
export class PlaythroughsService {
  constructor(private readonly prisma: PrismaService) {}

  public async createPlaythrough(userId: string, adventureVersionId: string): Promise<PlaythroughState> {
    const adventureVersion = await this.prisma.adventureVersion.findUnique({
      where: { id: adventureVersionId },
      select: { snapshot: true },
    });
    if (!adventureVersion) throw new ResourceNotFoundError('Adventure version not found');
    const snapshot = parsePublishedSnapshot(adventureVersion.snapshot);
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
    if (playthrough.status === 'COMPLETED') throw new PlaythroughCompletedError('Playthrough is completed');
    if (playthrough.revision !== revision) throw new RevisionConflictError('Playthrough revision conflict');
    const advanceSceneResult = advanceScene(snapshot, playthrough.currentSceneId, transitionId);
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
    if (!updatedPlaythrough) throw new RevisionConflictError('Playthrough state conflict');
    return mapPlaythroughState(updatedPlaythrough, snapshot);
  }

  public async getMyPlaythroughs(userId: string) {
    return this.prisma.playthrough.findMany({ where: { userId }, select: playthroughListItemSelect, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }] });
  }

  private async findPlaythroughWithSnapshot(userId: string, playthroughId: string) {
    const result = await this.prisma.playthrough.findUnique({ where: { id: playthroughId, userId }, select: playthroughWithSnapshotSelect });
    if (!result) throw new ResourceNotFoundError('Playthrough not found');
    const { adventureVersion, ...playthrough } = result;
    const snapshot = parsePublishedSnapshot(adventureVersion.snapshot);
    return { playthrough, snapshot };
  }
}

function parsePublishedSnapshot(snapshot: unknown) {
  const result = adventureSnapshotSchema.safeParse(snapshot);
  if (!result.success) throw new AdventureStateError('Published snapshot is invalid', { cause: result.error });
  return result.data;
}
