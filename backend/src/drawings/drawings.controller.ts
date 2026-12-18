import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { CurrentActor, UserGuard } from '../auth/guards.js';
import { DrawingsService } from './drawings.service.js';
import { CreateDrawingDto } from './dto/create-drawing.dto.js';
import { PatchDrawingDto, UpdateDrawingDto } from './dto/update-drawing.dto.js';
import type { Actor, Drawing, DrawingSummary } from './interfaces/drawing.interface.js';

/**
 * The drawing routes. Mounted twice: at `/api/drawings` for the signed-in user (their own
 * drawings) and at `/admin/api/drawings` for the admin (every drawing).
 */
export abstract class DrawingRoutes {
  constructor(protected readonly drawings: DrawingsService) {}

  @Get()
  list(@CurrentActor() actor: Actor): Promise<DrawingSummary[]> {
    return this.drawings.list(actor);
  }

  @Get(':id')
  get(@CurrentActor() actor: Actor, @Param('id') id: string): Promise<Drawing> {
    return this.drawings.get(actor, id);
  }

  @Post()
  create(@CurrentActor() actor: Actor, @Body() dto: CreateDrawingDto): Promise<Drawing> {
    return this.drawings.create(actor, dto);
  }

  @Put(':id')
  update(@CurrentActor() actor: Actor, @Param('id') id: string, @Body() dto: UpdateDrawingDto): Promise<Drawing> {
    return this.drawings.update(actor, id, dto);
  }

  @Patch(':id')
  patch(@CurrentActor() actor: Actor, @Param('id') id: string, @Body() dto: PatchDrawingDto): Promise<Drawing> {
    return this.drawings.patch(actor, id, dto);
  }

  @Post(':id/duplicate')
  duplicate(@CurrentActor() actor: Actor, @Param('id') id: string): Promise<Drawing> {
    return this.drawings.duplicate(actor, id);
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(@CurrentActor() actor: Actor, @Param('id') id: string): Promise<void> {
    await this.drawings.delete(actor, id);
  }
}

@Controller('api/drawings')
@UseGuards(UserGuard)
export class DrawingsController extends DrawingRoutes {
  constructor(drawings: DrawingsService) {
    super(drawings);
  }
}
