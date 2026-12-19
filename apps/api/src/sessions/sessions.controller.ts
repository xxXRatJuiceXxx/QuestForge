import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { SessionsService } from '@api/sessions/sessions.service.js';
import { CurrentUser } from '@nestjs/authentication';
import type { AuthenticatedUser } from '@api/authorization/authorization.type.js';

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}
  @Get()
  async getSessions(@CurrentUser() authenticatedUser: AuthenticatedUser) {
    return await this.sessionsService.findSessionsByUserId(authenticatedUser);
  }

  @HttpCode(204)
  @Post(':sessionId')
  async revokeSession(@Param('sessionId', ParseUUIDPipe) sessionId: string, @CurrentUser() authenticatedUser: AuthenticatedUser) {
    await this.sessionsService.revokeSessionsBySessionId(sessionId, authenticatedUser.id);
  }

  @HttpCode(204)
  @Post('others')
  async revokeAllSessions(@CurrentUser() authenticatedUser: AuthenticatedUser) {
    await this.sessionsService.revokeOtherSessions(authenticatedUser);
  }
}
