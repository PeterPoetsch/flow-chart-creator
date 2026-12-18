import {
  createParamDecorator,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Actor } from '../drawings/interfaces/drawing.interface.js';
import { SessionService } from './session.service.js';

export interface ActorRequest extends Request {
  actor?: Actor;
  /** Set by the admin Basic Auth middleware once the admin credentials were checked. */
  isAdmin?: boolean;
}

/** Requires a valid session cookie and makes the signed-in account the request's actor. */
@Injectable()
export class UserGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const req = http.getRequest<ActorRequest>();
    const session = await this.sessions.read(req);
    if (!session) throw new UnauthorizedException('Please sign in');
    if (session.renew) await this.sessions.issue(http.getResponse<Response>(), req, session.user);
    req.actor = { kind: 'user', userId: session.user.id };
    return true;
  }
}

/** Only for routes under /admin, which the admin Basic Auth middleware protects. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<ActorRequest>();
    if (!req.isAdmin) throw new ForbiddenException('Admin access required');
    req.actor = { kind: 'admin' };
    return true;
  }
}

/** The actor a guard established for this request. */
export const CurrentActor = createParamDecorator((_: unknown, context: ExecutionContext): Actor => {
  const actor = context.switchToHttp().getRequest<ActorRequest>().actor;
  if (!actor) throw new UnauthorizedException('Please sign in');
  return actor;
});
