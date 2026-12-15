import { Module } from '@nestjs/common';
import { UsersModule } from '@api/users/users.module.js';
import { AuthorizationController } from '@api/authorization/authorization.controller.js';
import { AuthorizationService } from '@api/authorization/authorization.service.js';
import { PasswordHasher } from '@nestjs/authentication';

@Module({
  imports: [UsersModule],
  controllers: [AuthorizationController],
  providers: [
    AuthorizationService,
    {
      provide: PasswordHasher,
      useFactory: () => new PasswordHasher(),
    },
  ],
})
export class AuthorizationModule {}
