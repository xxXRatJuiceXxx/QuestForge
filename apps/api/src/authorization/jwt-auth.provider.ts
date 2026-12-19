import { AuthenticationRegistry, JwtClaims } from '@nestjs/authentication';
import { JwtBearerProvider } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '@api/database/prisma.service.js';
import z from 'zod';
import { AuthenticatedUser } from '@api/authorization/authorization.type.js';

@Injectable()
export class JWTAuthProvider extends JwtBearerProvider<AuthenticatedUser> {
  constructor(
    private prisma: PrismaService,
    registry: AuthenticationRegistry,
  ) {
    super({ realm: 'questforge' });
    registry.registerProvider(this);
  }
  protected async validate({ sub, sessionId }: JwtClaims): Promise<AuthenticatedUser | null> {
    const ids = z
      .object({
        sub: z.uuid(),
        sessionId: z.uuid(),
      })
      .safeParse({ sub, sessionId });
    if (!ids.success) return null;
    const session = await this.prisma.session.findUnique({
      where: {
        id: ids.data.sessionId,
        userId: ids.data.sub,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        user: {
          select: { id: true, displayName: true },
        },
      },
    });

    if (!session) return null;

    return {
      ...session.user,
      sessionId: session.id,
    };
  }
}
