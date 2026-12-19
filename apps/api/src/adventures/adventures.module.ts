import { Module } from '@nestjs/common';
import { AdventuresService } from '@api/adventures/adventures.service.js';
import { PrismaModule } from '@api/database/prisma.module.js';
import { AdventuresController } from '@api/adventures/adventures.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [AdventuresController],
  providers: [AdventuresService],
})
export class AdventuresModule {}
