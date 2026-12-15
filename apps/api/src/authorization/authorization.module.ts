import { Module } from '@nestjs/common';
import { PrismaModule } from '@api/database/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [],
  providers: [],
})
export class AuthorizationModule {}
