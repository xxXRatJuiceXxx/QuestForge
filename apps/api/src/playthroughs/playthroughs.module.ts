import { Module } from '@nestjs/common';
import { PrismaModule } from '@api/database/prisma.module.js';
import { PlaythroughsController } from '@api/playthroughs/playthroughs.controller.js';
import { PlaythroughsService } from '@api/playthroughs/playthroughs.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [PlaythroughsController],
  providers: [PlaythroughsService],
})
export class PlaythroughsModule {}
