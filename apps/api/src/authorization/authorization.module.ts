import { Module } from '@nestjs/common';
import { UsersModule } from '@api/users/users.module.js';
import { AuthorizationController } from '@api/authorization/authorization.controller.js';
import { AuthorizationService } from '@api/authorization/authorization.service.js';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { JWTAuthProvider } from '@api/authorization/jwt-auth.provider.js';
import { ConfigService } from '@nestjs/config';

@Module({
  imports: [UsersModule, TokenService, ConfigService],
  controllers: [AuthorizationController],
  providers: [
    AuthorizationService,
    JWTAuthProvider,
    {
      provide: PasswordHasher,
      useFactory: () => new PasswordHasher(),
    },
  ],
})
export class AuthorizationModule {}
