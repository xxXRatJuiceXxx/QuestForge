import { Injectable } from '@nestjs/common';
import type { RefreshTokenRecord, RefreshTokenStore } from '@nestjs/authentication';
import { z } from 'zod';
import { PrismaService } from '@api/database/prisma.service.js';
import type { Prisma } from '@api/generated/prisma/client.js';
import { AuthenticationStorage } from '@nestjs/authentication';
const claimsSchema = z.record(z.string(), z.json());

@Injectable()
export class PrismaRefreshTokenStore implements RefreshTokenStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.prisma.session.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const session = await this.prisma.session.findUnique({ select: { revokedAt: true }, where: { familyId } });
    return Boolean(session?.revokedAt);
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.prisma.session.updateMany({ where: { userId: userId }, data: { revokedAt: new Date() } });
  }

  async getRefreshToken(refreshTokenHash: string): Promise<RefreshTokenRecord | undefined> {
    const refreshToken = await this.prisma.refreshToken.findUnique({
      where: { refreshTokenHash: refreshTokenHash },
      include: { session: true },
    });
    if (!refreshToken) return undefined;
    return {
      id: refreshTokenHash,
      familyId: refreshToken.session.familyId,
      userId: refreshToken.session.userId,
      familyExpiresAt: refreshToken.session.expiresAt,
      createdAt: refreshToken.createdAt,
      expiresAt: refreshToken.expiresAt,
      ...(refreshToken.usedAt === null ? {} : { usedAt: refreshToken.usedAt }),
      ...(refreshToken.claims === null ? {} : { claims: claimsSchema.parse(refreshToken.claims) }),
    };
  }

  async markRefreshTokenUsed(refreshTokenHash: string, usedAt: Date): Promise<boolean> {
    const { count } = await this.prisma.refreshToken.updateMany({
      where: {
        refreshTokenHash,
        usedAt: null,
      },
      data: {
        usedAt,
      },
    });
    return count === 1;
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    const claims = record.claims === undefined ? undefined : claimsSchema.parse(record.claims);

    await this.prisma.$transaction(async (tx) => {
      const sessionId = await this.findOrCreateSessionId(tx, record);
      await tx.refreshToken.create({
        data: {
          refreshTokenHash: record.id,
          sessionId,
          createdAt: record.createdAt,
          expiresAt: record.expiresAt,
          ...(record.usedAt === undefined ? {} : { usedAt: record.usedAt }),
          ...(claims === undefined ? {} : { claims }),
        },
      });
    });
  }

  private async findOrCreateSessionId(tx: Prisma.TransactionClient, record: RefreshTokenRecord): Promise<string> {
    const sessionId = z.uuid().optional().parse(record.claims?.sessionId);
    await tx.session.createMany({
      data: {
        ...(sessionId === undefined ? {} : { id: sessionId }),
        familyId: record.familyId,
        userId: record.userId,
        createdAt: record.createdAt,
        expiresAt: record.familyExpiresAt,
      },
      skipDuplicates: true,
    });
    const session = await tx.session.findUniqueOrThrow({
      where: { familyId: record.familyId },
      select: { id: true },
    });
    return session.id;
  }
}
