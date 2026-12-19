import { Module } from '@nestjs/common';
import { UsersController } from '@api/users/users.controller.js';
import { UsersService } from '@api/users/users.service.js';
import { PrismaModule } from '@api/database/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
