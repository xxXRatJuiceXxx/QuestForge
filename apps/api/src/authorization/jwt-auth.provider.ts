import { AuthenticationRegistry, JwtClaims } from '@nestjs/authentication';
import { JwtBearerProvider } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { User } from '@api/users/user.type.js';
import { PrismaService } from '@api/database/prisma.service.js';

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
    if (typeof sub !== 'string' || typeof sessionId !== 'string') {
      return null;
    }
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId, userId: sub, revokedAt: null },
      select: { user: true },
    });
    return session?.user ?? null;
  }
}
