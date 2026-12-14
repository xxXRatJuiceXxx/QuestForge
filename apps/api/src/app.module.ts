import { Module } from '@nestjs/common';
import { AppController } from '@api/app.controller.js';
import { UsersModule } from '@api/users/users.module.js';

@Module({
  imports: [UsersModule],
  controllers: [AppController],
})
export class AppModule {}
