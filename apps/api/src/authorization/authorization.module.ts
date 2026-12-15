import { Module } from '@nestjs/common';
import { PrismaModule } from '@api/database/prisma.module.js';
import { UsersModule } from '@api/users/users.module.js';
import { AuthorizationController } from '@api/authorization/authorization.controller.js';
import { AuthorizationService } from '@api/authorization/authorization.service.js';

@Module({
  imports: [PrismaModule, UsersModule],
  controllers: [AuthorizationController],
  providers: [AuthorizationService],
})
export class AuthorizationModule {}
