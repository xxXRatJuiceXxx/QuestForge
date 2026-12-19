import { Module } from '@nestjs/common';
import { UsersModule } from '@api/users/users.module.js';
import { AuthorizationController } from '@api/authorization/authorization.controller.js';
import { AuthorizationService } from '@api/authorization/authorization.service.js';
import { PasswordHasher } from '@nestjs/authentication';
import { JWTAuthProvider } from '@api/authorization/jwt-auth.provider.js';
import { PrismaRefreshTokenStore } from '@api/authorization/refresh-token.store.js';

@Module({
  imports: [UsersModule],
  controllers: [AuthorizationController],
  providers: [
    AuthorizationService,
    JWTAuthProvider,
    PrismaRefreshTokenStore,
    {
      provide: PasswordHasher,
      useFactory: () => new PasswordHasher(),
    },
  ],
})
export class AuthorizationModule {}
