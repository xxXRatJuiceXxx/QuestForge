import { Injectable } from '@nestjs/common';
import { PrismaService } from '@api/database/prisma.service.js';
import { publicSessionSelect } from '@api/sessions/session.projection.js';
import type { AuthenticatedUser } from '@api/authorization/authorization.type.js';

@Injectable()
export class SessionsService {
  constructor(private readonly prismaService: PrismaService) {}

  public async findSessionsByUserId(authenticatedUser: AuthenticatedUser) {
    const sessions = await this.prismaService.session.findMany({ select: publicSessionSelect, where: { userId: authenticatedUser.id }, orderBy: { createdAt: 'desc' } });
    return sessions.map((session) => ({ ...session, isCurrent: session.id === authenticatedUser.sessionId }));
  }

  public async revokeSessionsBySessionId(sessionId: string, userId: string) {
    await this.prismaService.session.updateMany({
      where: { userId, id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  public async revokeOtherSessions(authenticatedUser: AuthenticatedUser) {
    const currentDate = new Date();
    await this.prismaService.session.updateMany({
      where: { userId: authenticatedUser.id, NOT: { id: authenticatedUser.sessionId }, revokedAt: null, expiresAt: { gt: currentDate } },
      data: { revokedAt: new Date(), expiresAt: currentDate },
    });
  }
}
