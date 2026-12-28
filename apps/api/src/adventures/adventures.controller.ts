import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put, Res } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { AdventuresService } from '@api/adventures/adventures.service.js';
import type { AuthenticatedUser } from '@api/authorization/authorization.type.js';
import * as adventureSchema from '@api/adventures/schemas/adventureSchema.js';
import { createAdventureSchema } from '@api/adventures/schemas/adventureSchema.js';
import { AdventureDraftService } from '@api/adventures/draft/adventure-draft.service.js';
import { type AdventureDraft, adventureDraftSchema } from '@api/adventures/schemas/adventure-draft.schema.js';
import { AdventurePublicationService } from '@api/adventures/publication/adventure-publication.service.js';
import { type PublishAdventureDto, publishAdventureSchema } from '@api/adventures/schemas/adventure-publication.schema.js';
import type { Response } from 'express';

@Controller('/adventures')
export class AdventuresController {
  constructor(
    private readonly adventuresService: AdventuresService,
    private readonly adventureDraftService: AdventureDraftService,
    private readonly adventurePublicationService: AdventurePublicationService,
  ) {}

  @Post()
  async createAdventure(
    @CurrentUser() authenticatedUser: AuthenticatedUser,
    @Body({ schema: createAdventureSchema }) createAdventureDto: adventureSchema.CreateAdventureDto,
  ) {
    return await this.adventuresService.createAdventure(authenticatedUser.id, createAdventureDto);
  }

  @Get()
  async getMyAdventures(@CurrentUser() authenticatedUser: AuthenticatedUser) {
    return await this.adventuresService.findAdventuresByOwnerId(authenticatedUser.id);
  }

  @Get(':adventureId')
  async getAdventureById(@CurrentUser() authenticatedUser: AuthenticatedUser, @Param('adventureId', ParseUUIDPipe) adventureId: string) {
    return await this.adventuresService.findAdventureById(authenticatedUser.id, adventureId);
  }

  @Patch(':adventureId')
  async updateAdventureById(
    @CurrentUser() authenticatedUser: AuthenticatedUser,
    @Param('adventureId', ParseUUIDPipe) adventureId: string,
    @Body({ schema: adventureSchema.updateAdventureSchema }) updateAdventureDto: adventureSchema.UpdateAdventureDto,
  ) {
    return await this.adventuresService.updateAdventureById(authenticatedUser.id, adventureId, updateAdventureDto);
  }

  @HttpCode(204)
  @Delete(':adventureId')
  async deleteAdventureById(@CurrentUser() authenticatedUser: AuthenticatedUser, @Param('adventureId', ParseUUIDPipe) adventureId: string) {
    return await this.adventuresService.deleteAdventureById(authenticatedUser.id, adventureId);
  }

  @Get(':adventureId/draft')
  async getDraft(@CurrentUser() authenticatedUser: AuthenticatedUser, @Param('adventureId', ParseUUIDPipe) adventureId: string) {
    return this.adventureDraftService.findAdventureById(authenticatedUser.id, adventureId);
  }

  @Put(':adventureId/draft')
  @HttpCode(200)
  async saveDraft(
    @CurrentUser() authenticatedUser: AuthenticatedUser,
    @Param('adventureId', ParseUUIDPipe) adventureId: string,
    @Body({ schema: adventureDraftSchema }) adventureDraft: AdventureDraft,
  ): Promise<AdventureDraft> {
    return this.adventureDraftService.saveDraft(authenticatedUser.id, adventureId, adventureDraft);
  }

  @Post(':adventureId/publish')
  async publishAdventure(
    @CurrentUser() authenticatedUser: AuthenticatedUser,
    @Param('adventureId', ParseUUIDPipe) adventureId: string,
    @Body({ schema: publishAdventureSchema }) { draftRevision }: PublishAdventureDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { version, created } = await this.adventurePublicationService.publishAdventure(authenticatedUser.id, adventureId, draftRevision);
    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return version;
  }
}
