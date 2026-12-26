import { Module } from '@nestjs/common';
import { AdventuresService } from '@api/adventures/adventures.service.js';
import { PrismaModule } from '@api/database/prisma.module.js';
import { AdventuresController } from '@api/adventures/adventures.controller.js';
import { AdventureDraftService } from '@api/adventures/draft/adventure-draft.service.js';
import { AdventurePublicationService } from '@api/adventures/publication/adventure-publication.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [AdventuresController],
  providers: [AdventuresService, AdventureDraftService, AdventurePublicationService],
})
export class AdventuresModule {}
