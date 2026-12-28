import { Injectable } from '@nestjs/common';
import { ResourceNotFoundError } from '@api/common/errors/resource-not-found.error.js';
import { RevisionConflictError } from '@api/common/errors/revision-conflict.error.js';
import { PrismaService } from '@api/database/prisma.service.js';
import { adventurePublicationSelect, publicAdventureVersionSelect } from '@api/adventures/adventure.projection.js';
import { convertToAdventureSnapshot } from '@api/adventures/publication/adventure-snapshot.mapper.js';
import { validateAdventureGraph } from '@api/quest-runtime/validators/adventure-graph.validator.js';
import type { Prisma } from '@api/generated/prisma/client.js';

@Injectable()
export class AdventurePublicationService {
  constructor(private readonly prisma: PrismaService) {}

  public async publishAdventure(ownerId: string, adventureId: string, draftRevision: number) {
    return this.prisma.$transaction(async (tx) => {
      const currentRevision = await this.lockAdventure(tx, ownerId, adventureId);

      if (currentRevision !== draftRevision) throw new RevisionConflictError('Draft revision conflict');
      const existingVersion = await tx.adventureVersion.findUnique({
        where: {
          adventureId_draftRevision: {
            adventureId,
            draftRevision,
          },
        },
        select: publicAdventureVersionSelect,
      });

      if (existingVersion) {
        return {
          version: existingVersion,
          created: false,
        };
      }

      const adventure = await tx.adventure.findUnique({ where: { id: adventureId, ownerId }, select: adventurePublicationSelect });
      if (!adventure) throw new ResourceNotFoundError('Adventure not found');
      const snapshot = convertToAdventureSnapshot(adventure);
      validateAdventureGraph(snapshot);
      const { _max } = await tx.adventureVersion.aggregate({
        where: { adventureId },
        _max: { version: true },
      });
      const nextVersion = (_max.version ?? 0) + 1;
      const createdVersion = await tx.adventureVersion.create({
        data: {
          adventureId,
          draftRevision,
          title: snapshot.title,
          version: nextVersion,
          snapshot,
        },
        select: publicAdventureVersionSelect,
      });
      return {
        version: createdVersion,
        created: true,
      };
    });
  }

  private async lockAdventure(tx: Prisma.TransactionClient, ownerId: string, adventureId: string): Promise<number> {
    const [adventure] = await tx.$queryRaw<{ draftRevision: number }[]>`
      SELECT draft_revision AS "draftRevision"
      FROM adventure
      WHERE id = ${adventureId}::uuid
      AND owner_id = ${ownerId}::uuid
        FOR UPDATE
    `;
    if (!adventure) throw new ResourceNotFoundError('Adventure not found');
    return adventure.draftRevision;
  }
}
