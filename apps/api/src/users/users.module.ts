import { Module } from '@nestjs/common';
import { UsersController } from '@api/users/users.controller.js';
import { UsersService } from '@api/users/users.service.js';

@Module({
  imports: [],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
