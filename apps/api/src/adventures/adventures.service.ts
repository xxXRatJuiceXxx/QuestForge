import type { CreateAdventureDto, UpdateAdventureDto } from '@api/adventures/schemas/adventureSchema.js';
import { PrismaService } from '@api/database/prisma.service.js';
import { publicAdventureSelect } from '@api/adventures/adventure.projection.js';
import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@api/generated/prisma/client.js';

@Injectable()
export class AdventuresService {
  constructor(private readonly prismaService: PrismaService) {}

  async createAdventure(ownerId: string, adventure: CreateAdventureDto) {
    return await this.prismaService.adventure.create({
      data: {
        ownerId,
        description: adventure.description,
        title: adventure.title,
      },
      select: publicAdventureSelect,
    });
  }

  async findAdventuresByOwnerId(ownerId: string) {
    return await this.prismaService.adventure.findMany({ where: { ownerId }, orderBy: { updatedAt: 'desc' }, select: publicAdventureSelect });
  }

  async findAdventureById(authUserId: string, adventureId: string) {
    return await this.prismaService.adventure.findUniqueOrThrow({ where: { id: adventureId, ownerId: authUserId }, select: publicAdventureSelect });
  }

  async updateAdventureById(authUserId: string, adventureId: string, updateAdventureDto: UpdateAdventureDto) {
    const { title, description } = updateAdventureDto;
    const differences: Prisma.AdventureWhereInput[] = [];
    if (title !== undefined) differences.push({ title: { not: title } });
    if (description !== undefined) differences.push({ description: { not: description } });

    const [updated] = await this.prismaService.adventure.updateManyAndReturn({
      where: { id: adventureId, ownerId: authUserId, OR: differences },
      data: { title, description, draftRevision: { increment: 1 } },
      select: publicAdventureSelect,
    });

    return updated ?? this.findAdventureById(authUserId, adventureId);
  }

  async deleteAdventureById(authUserId: string, adventureId: string) {
    try {
      await this.prismaService.adventure.delete({ where: { id: adventureId, ownerId: authUserId } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictException('Published adventures cannot be deleted');
      }
      throw error;
    }
  }
}
