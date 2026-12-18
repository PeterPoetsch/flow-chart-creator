import type { INestApplication } from '@nestjs/common';
import { SESSION_COOKIE, SessionService } from '../src/auth/session.service.js';
import { UsersService } from '../src/auth/users.service.js';

/** Creates an account and returns a Cookie header for a session of it (no passkey ceremony). */
export async function signIn(app: INestApplication, email: string): Promise<{ userId: string; cookie: string }> {
  const users = app.get(UsersService);
  const { user } = await users.create(email);
  const { value } = await app.get(SessionService).create(user);
  return { userId: user.id, cookie: `${SESSION_COOKIE}=${encodeURIComponent(value)}` };
}
