import { Inject, Injectable } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import { atomicWrite, isNotFound } from '../common/fs-utils.js';
import { DATA_DIR } from '../drawings/drawing-storage.service.js';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';
import { UsersService, type StoredUser } from './users.service.js';

export const SESSION_COOKIE = 'fs_session';

/**
 * Stateless session cookie: `userId.sessionVersion.expiresAt.signature` (HMAC-SHA256).
 * It is checked against the user list on every request, so deleting a user or
 * "sign out everywhere" (which bumps the session version) ends their sessions at once.
 */
@Injectable()
export class SessionService {
  private secret: Promise<Buffer> | null = null;

  constructor(
    @Inject(DATA_DIR) private readonly dataDir: string,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
    private readonly users: UsersService,
  ) {}

  /** The signed cookie value for a new session of `user`. */
  async create(user: StoredUser): Promise<{ value: string; expires: number }> {
    const expires = Date.now() + this.config.sessionTtlMs;
    const payload = `${user.id}.${user.sessionVersion}.${expires}`;
    return { value: `${payload}.${await this.sign(payload)}`, expires };
  }

  async issue(res: Response, req: Request, user: StoredUser): Promise<void> {
    const { value, expires } = await this.create(user);
    res.cookie(SESSION_COOKIE, value, {
      httpOnly: true,
      sameSite: 'lax',
      secure: req.secure,
      path: '/',
      expires: new Date(expires),
    });
  }

  clear(res: Response, req: Request): void {
    res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });
  }

  /** The signed-in user, or undefined. Also reports whether the cookie should be renewed. */
  async read(req: Request): Promise<{ user: StoredUser; renew: boolean } | undefined> {
    const raw = readCookie(req, SESSION_COOKIE);
    if (!raw) return undefined;
    const parts = raw.split('.');
    if (parts.length !== 4) return undefined;
    const [userId, version, expires, signature] = parts;
    const expected = Buffer.from(await this.sign(`${userId}.${version}.${expires}`));
    const given = Buffer.from(signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return undefined;
    const expiresAt = Number(expires);
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return undefined;
    const user = await this.users.findById(userId);
    if (!user || String(user.sessionVersion) !== version) return undefined;
    // Sliding sessions: renew once less than half of the lifetime is left.
    return { user, renew: expiresAt - Date.now() < this.config.sessionTtlMs / 2 };
  }

  private async sign(payload: string): Promise<string> {
    return createHmac('sha256', await this.getSecret()).update(payload).digest('base64url');
  }

  private getSecret(): Promise<Buffer> {
    if (this.config.sessionSecret) return Promise.resolve(Buffer.from(this.config.sessionSecret, 'utf8'));
    this.secret ??= this.loadOrCreateSecret().catch((err) => {
      this.secret = null;
      throw err;
    });
    return this.secret;
  }

  private async loadOrCreateSecret(): Promise<Buffer> {
    const file = path.join(this.dataDir, 'auth', 'session-secret');
    try {
      const stored = (await fs.readFile(file, 'utf8')).trim();
      if (stored.length >= 32) return Buffer.from(stored, 'utf8');
    } catch (err) {
      if (!isNotFound(err)) throw err;
    }
    const secret = randomBytes(48).toString('base64url');
    await fs.mkdir(path.dirname(file), { recursive: true });
    await atomicWrite(file, secret + '\n', 0o600);
    return Buffer.from(secret, 'utf8');
  }
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}
