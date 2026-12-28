import { Module } from '@nestjs/common';
import { AppController } from '@api/app.controller.js';
import { UsersModule } from '@api/users/users.module.js';
import { resolve } from 'node:path';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthorizationModule } from '@api/authorization/authorization.module.js';
import { AuthenticationModule } from '@nestjs/authentication';
import { SessionsModule } from '@api/sessions/sessions.module.js';
import { AdventuresModule } from '@api/adventures/adventures.module.js';
import { PlaythroughsModule } from '@api/playthroughs/playthroughs.module.js';
import { APP_FILTER } from '@nestjs/core';
import { DomainExceptionFilter } from '@api/common/filters/domain-exception.filter.js';

@Module({
  imports: [
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        accessToken: {
          key: configService.getOrThrow<string>('JWT_SECRET'),
          issuer: 'questforge-api',
          audience: 'questforge-web',
          ttl: '15m',
        },
        refreshToken: {
          ttl: '7d',
          absoluteTtl: '7d',
        },
      }),
    }),
    AuthorizationModule,
    UsersModule,
    AdventuresModule,
    PlaythroughsModule,
    SessionsModule,
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: resolve(import.meta.dirname, '../../../.env'),
    }),
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: DomainExceptionFilter,
    },
  ],
  controllers: [AppController],
})
export class AppModule {}
