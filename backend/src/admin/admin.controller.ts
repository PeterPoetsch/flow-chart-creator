import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { AdminGuard, CurrentActor } from '../auth/guards.js';
import { UsersService } from '../auth/users.service.js';
import { DrawingRoutes } from '../drawings/drawings.controller.js';
import { DrawingsService } from '../drawings/drawings.service.js';
import type { Actor, Drawing, DrawingSummary } from '../drawings/interfaces/drawing.interface.js';
import { CreateUserDto, TransferDrawingDto } from './admin.dto.js';

/** All drawings, with the owner's email, for the admin area. */
@Controller('admin/api/drawings')
@UseGuards(AdminGuard)
export class AdminDrawingsController extends DrawingRoutes {
  constructor(
    drawings: DrawingsService,
    private readonly users: UsersService,
  ) {
    super(drawings);
  }

  @Get()
  override async list(@CurrentActor() actor: Actor): Promise<Array<DrawingSummary & { ownerEmail: string | null }>> {
    const [drawings, users] = await Promise.all([this.drawings.list(actor), this.users.list()]);
    const emails = new Map(users.map((u) => [u.id, u.email]));
    return drawings.map((d) => ({ ...d, ownerEmail: d.ownerId ? (emails.get(d.ownerId) ?? null) : null }));
  }

  @Post(':id/owner')
  @HttpCode(200)
  async transfer(@Param('id') id: string, @Body() dto: TransferDrawingDto): Promise<Drawing> {
    const ownerId = dto.ownerId ?? null;
    if (ownerId && !(await this.users.findById(ownerId))) throw new NotFoundException('User not found');
    return this.drawings.transfer(id, ownerId);
  }
}

/**
 * Account management. There is no email delivery: creating a user (or a new invite)
 * returns a one-time token; the admin passes the invite link on, and the user opens it
 * to create a passkey.
 */
@Controller('admin/api/users')
@UseGuards(AdminGuard)
export class AdminUsersController {
  constructor(
    private readonly users: UsersService,
    private readonly drawings: DrawingsService,
  ) {}

  @Get()
  async list() {
    const [users, drawings] = await Promise.all([this.users.list(), this.drawings.list({ kind: 'admin' })]);
    const counts = new Map<string, number>();
    for (const d of drawings) if (d.ownerId) counts.set(d.ownerId, (counts.get(d.ownerId) ?? 0) + 1);
    return users.map((u) => ({ ...this.users.toView(u), drawingCount: counts.get(u.id) ?? 0 }));
  }

  @Post()
  async create(@Body() dto: CreateUserDto) {
    const { user, token } = await this.users.create(dto.email);
    return { user: { ...this.users.toView(user), drawingCount: 0 }, inviteToken: token };
  }

  @Post(':id/invite')
  @HttpCode(200)
  async reinvite(@Param('id') id: string) {
    const { user, token } = await this.users.reinvite(id);
    return { user: this.users.toView(user), inviteToken: token };
  }

  @Post(':id/sign-out')
  @HttpCode(204)
  async signOut(@Param('id') id: string): Promise<void> {
    await this.users.signOutEverywhere(id);
  }

  @Delete(':id/passkeys/:credentialId')
  @HttpCode(204)
  async removePasskey(@Param('id') id: string, @Param('credentialId') credentialId: string): Promise<void> {
    await this.users.removePasskey(id, credentialId);
  }

  /** The user's drawings stay; they become admin-only until transferred to someone else. */
  @Delete(':id')
  @HttpCode(204)
  async delete(@Param('id') id: string): Promise<void> {
    await this.users.delete(id);
  }
}
