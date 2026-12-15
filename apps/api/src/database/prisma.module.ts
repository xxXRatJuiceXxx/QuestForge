import { Global, Module } from '@nestjs/common';
import { PrismaService } from '@api/database/prisma.service.js';

@Global()
@Module({
  imports: [],
  exports: [PrismaService],
  providers: [PrismaService],
})
export class PrismaModule {}
