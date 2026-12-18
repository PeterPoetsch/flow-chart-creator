import { Body, Controller, Get, HttpCode, NotFoundException, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { InviteTokenDto, LoginVerifyDto, RegisterVerifyDto } from './dto.js';
import { UserGuard, type ActorRequest } from './guards.js';
import { PasskeyService } from './passkey.service.js';
import { SessionService } from './session.service.js';
import { UsersService, type StoredUser } from './users.service.js';

/** Public sign-in endpoints: invite → create passkey, passkey → session cookie. */
@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly users: UsersService,
    private readonly passkeys: PasskeyService,
    private readonly sessions: SessionService,
  ) {}

  @Get('me')
  @UseGuards(UserGuard)
  async me(@Req() req: ActorRequest) {
    const actor = req.actor;
    const user = actor?.kind === 'user' ? await this.users.getById(actor.userId) : undefined;
    if (!user) throw new NotFoundException('User not found');
    return toMe(user);
  }

  /** Lets the invite page greet the user before they create a passkey. */
  @Get('invite/:token')
  async invite(@Param('token') token: string) {
    const user = await this.users.findByInviteToken(token);
    if (!user) throw new NotFoundException('This invite link is invalid or has expired. Ask your admin for a new one.');
    return { email: user.email, hasPasskeys: user.passkeys.length > 0, expiresAt: user.invite?.expiresAt };
  }

  @Post('register/options')
  @HttpCode(200)
  registerOptions(@Body() dto: InviteTokenDto) {
    return this.passkeys.registrationOptions(dto.token);
  }

  @Post('register/verify')
  @HttpCode(200)
  async registerVerify(@Body() dto: RegisterVerifyDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = await this.passkeys.verifyRegistration(dto.token, dto.flowId, dto.response);
    await this.sessions.issue(res, req, user);
    return toMe(user);
  }

  @Post('login/options')
  @HttpCode(200)
  loginOptions() {
    return this.passkeys.authenticationOptions();
  }

  @Post('login/verify')
  @HttpCode(200)
  async loginVerify(@Body() dto: LoginVerifyDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = await this.passkeys.verifyAuthentication(dto.flowId, dto.response);
    await this.sessions.issue(res, req, user);
    return toMe(user);
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): void {
    this.sessions.clear(res, req);
  }
}

function toMe(user: StoredUser) {
  return { id: user.id, email: user.email };
}
