import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { DrawingsService } from './drawings.service.js';
import { CreateDrawingDto } from './dto/create-drawing.dto.js';
import { PatchDrawingDto, UpdateDrawingDto } from './dto/update-drawing.dto.js';
import type { Drawing, DrawingSummary } from './interfaces/drawing.interface.js';

@Controller('drawings')
export class DrawingsController {
  constructor(private readonly drawings: DrawingsService) {}

  @Get()
  list(): Promise<DrawingSummary[]> {
    return this.drawings.list();
  }

  @Get(':id')
  get(@Param('id') id: string): Promise<Drawing> {
    return this.drawings.get(id);
  }

  @Post()
  create(@Body() dto: CreateDrawingDto): Promise<Drawing> {
    return this.drawings.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateDrawingDto): Promise<Drawing> {
    return this.drawings.update(id, dto);
  }

  @Patch(':id')
  patch(@Param('id') id: string, @Body() dto: PatchDrawingDto): Promise<Drawing> {
    return this.drawings.patch(id, dto);
  }

  @Post(':id/duplicate')
  duplicate(@Param('id') id: string): Promise<Drawing> {
    return this.drawings.duplicate(id);
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(@Param('id') id: string): Promise<void> {
    await this.drawings.delete(id);
  }
}
