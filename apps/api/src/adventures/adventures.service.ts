import type { CreateAdventureDto, UpdateAdventureDto } from '@api/adventures/schemas/adventureSchema.js';
import { PrismaService } from '@api/database/prisma.service.js';
import { publicAdventureSelect } from '@api/adventures/adventure.projection.js';
import { Injectable } from '@nestjs/common';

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
    return await this.prismaService.adventure.update({ where: { id: adventureId, ownerId: authUserId }, data: { ...updateAdventureDto }, select: publicAdventureSelect });
  }

  async deleteAdventureById(authUserId: string, adventureId: string) {
    await this.prismaService.adventure.delete({ where: { id: adventureId, ownerId: authUserId } });
  }
}
