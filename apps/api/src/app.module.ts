import { Module } from '@nestjs/common';
import { AppController } from '@api/app.controller.js';
import { UsersModule } from '@api/users/users.module.js';
import { resolve } from 'node:path';
import { ConfigModule } from '@nestjs/config';
import { AuthorizationModule } from '@api/authorization/authorization.module.js';

@Module({
  imports: [
    AuthorizationModule,
    UsersModule,
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: resolve(import.meta.dirname, '../../../.env'),
    }),
  ],
  controllers: [AppController],
})
export class AppModule {}
