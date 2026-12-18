import { AuthenticationRegistry, JwtClaims } from '@nestjs/authentication';
import { JwtBearerProvider } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { User } from '@api/users/user.type.js';
import { PrismaService } from '@api/database/prisma.service.js';
import z from 'zod';

@Injectable()
export class JWTAuthProvider extends JwtBearerProvider<User> {
  constructor(
    private prisma: PrismaService,
    registry: AuthenticationRegistry,
  ) {
    super({ realm: 'questforge' });
    registry.registerProvider(this);
  }
  protected async validate({ sub, sessionId }: JwtClaims) {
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
        user: {
          select: { id: true, displayName: true },
        },
      },
    });

    return session?.user ?? null;
  }
}
