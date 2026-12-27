import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { AuthenticatedUser } from '@api/authorization/authorization.type.js';
import { PlaythroughsService } from '@api/playthroughs/playthroughs.service.js';
import type { PlaythroughState } from '@api/playthroughs/playthrough.mapper.js';
import { createPlaythroughSchema, type CreatePlaythroughDto } from '@api/playthroughs/schemas/create-playthrough.schema.js';
import { advancePlaythroughSchema, type AdvancePlaythroughDto } from '@api/playthroughs/schemas/advance-playthrough.schema.js';

@Controller('playthroughs')
export class PlaythroughsController {
  constructor(private readonly playthroughsService: PlaythroughsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createPlaythrough(
    @CurrentUser() authenticatedUser: AuthenticatedUser,
    @Body({ schema: createPlaythroughSchema })
    { adventureVersionId }: CreatePlaythroughDto,
  ): Promise<PlaythroughState> {
    return this.playthroughsService.createPlaythrough(authenticatedUser.id, adventureVersionId);
  }

  @Get(':playthroughId')
  async getPlaythrough(@CurrentUser() authenticatedUser: AuthenticatedUser, @Param('playthroughId', ParseUUIDPipe) playthroughId: string): Promise<PlaythroughState> {
    return this.playthroughsService.getPlaythrough(authenticatedUser.id, playthroughId);
  }

  @Post(':playthroughId/advance')
  @HttpCode(HttpStatus.OK)
  async advancePlaythrough(
    @CurrentUser() authenticatedUser: AuthenticatedUser,
    @Param('playthroughId', ParseUUIDPipe) playthroughId: string,
    @Body({ schema: advancePlaythroughSchema })
    { transitionId, revision }: AdvancePlaythroughDto,
  ): Promise<PlaythroughState> {
    return this.playthroughsService.advancePlaythrough(authenticatedUser.id, playthroughId, transitionId, revision);
  }

  @Get()
  async getMyPlaythroughs(@CurrentUser() authenticatedUser: AuthenticatedUser) {
    return this.playthroughsService.getMyPlaythroughs(authenticatedUser.id);
  }
}
