import { Module } from '@nestjs/common';
import { PrismaService } from '@api/database/prisma.service.js';

@Module({
  imports: [],
  exports: [PrismaService],
  providers: [PrismaService],
})
export class PrismaModule {}
