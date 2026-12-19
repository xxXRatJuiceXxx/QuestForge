import { Module } from '@nestjs/common';
import { PrismaModule } from '@api/database/prisma.module.js';
import { SessionsController } from '@api/sessions/sessions.controller.js';
import { SessionsService } from '@api/sessions/sessions.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [SessionsController],
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {}
