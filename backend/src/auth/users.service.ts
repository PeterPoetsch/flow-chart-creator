import { ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { atomicWrite, isNotFound, TaskQueue } from '../common/fs-utils.js';
import { DATA_DIR } from '../drawings/drawing-storage.service.js';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';

export interface StoredPasskey {
  /** Credential id, base64url. */
  id: string;
  /** COSE public key, base64url. */
  publicKey: string;
  counter: number;
  transports?: string[];
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface StoredUser {
  id: string;
  email: string;
  createdAt: string;
  lastLoginAt: string | null;
  /** Bumped to sign the user out on every device. */
  sessionVersion: number;
  /** Open invite. Only the SHA-256 of the token is stored; the token itself is shown once. */
  invite: { tokenHash: string; createdAt: string; expiresAt: string } | null;
  passkeys: StoredPasskey[];
}

/** What the admin area shows about a user. */
export interface UserView {
  id: string;
  email: string;
  createdAt: string;
  lastLoginAt: string | null;
  invite: { createdAt: string; expiresAt: string; expired: boolean } | null;
  passkeys: Array<Pick<StoredPasskey, 'id' | 'backedUp' | 'createdAt' | 'lastUsedAt'>>;
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/**
 * Accounts, invites and passkeys in `{dataDir}/auth/users.json`.
 * Accounts are identified by email. There is no password and no email is ever sent:
 * the admin creates an invite and hands the link over; the user creates a passkey with it.
 */
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly file: string;
  private readonly queue = new TaskQueue();
  private cache: StoredUser[] | null = null;

  constructor(
    @Inject(DATA_DIR) dataDir: string,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {
    this.file = path.join(dataDir, 'auth', 'users.json');
  }

  async list(): Promise<StoredUser[]> {
    return [...(await this.load())].sort((a, b) => a.email.localeCompare(b.email));
  }

  async findById(id: string): Promise<StoredUser | undefined> {
    return (await this.load()).find((u) => u.id === id);
  }

  async getById(id: string): Promise<StoredUser> {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /** The user an unexpired invite token belongs to. */
  async findByInviteToken(token: string): Promise<StoredUser | undefined> {
    if (typeof token !== 'string' || token.length < 20 || token.length > 200) return undefined;
    const tokenHash = hashToken(token);
    const now = Date.now();
    return (await this.load()).find(
      (u) => u.invite && u.invite.tokenHash === tokenHash && Date.parse(u.invite.expiresAt) > now,
    );
  }

  async findByPasskey(credentialId: string): Promise<{ user: StoredUser; passkey: StoredPasskey } | undefined> {
    for (const user of await this.load()) {
      const passkey = user.passkeys.find((p) => p.id === credentialId);
      if (passkey) return { user, passkey };
    }
    return undefined;
  }

  /** Creates an account with an invite. Returns the invite token (shown once). */
  create(email: string): Promise<{ user: StoredUser; token: string }> {
    return this.mutate((users) => {
      const normalised = normaliseEmail(email);
      if (users.some((u) => u.email === normalised)) {
        throw new ConflictException(`An account for ${normalised} already exists`);
      }
      const token = newToken();
      const user: StoredUser = {
        id: randomUUID(),
        email: normalised,
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
        sessionVersion: 1,
        invite: this.newInvite(token),
        passkeys: [],
      };
      users.push(user);
      return { user, token };
    });
  }

  /** Replaces the user's invite with a new one (lost device, another device, expired link). */
  reinvite(id: string): Promise<{ user: StoredUser; token: string }> {
    return this.mutate((users) => {
      const user = findOrThrow(users, id);
      const token = newToken();
      user.invite = this.newInvite(token);
      return { user, token };
    });
  }

  /** Stores a passkey created with an invite and uses the invite up. */
  addPasskey(id: string, passkey: Omit<StoredPasskey, 'createdAt' | 'lastUsedAt'>): Promise<StoredUser> {
    return this.mutate((users) => {
      const user = findOrThrow(users, id);
      if (users.some((u) => u.passkeys.some((p) => p.id === passkey.id))) {
        throw new ConflictException('This passkey is already registered');
      }
      const now = new Date().toISOString();
      user.passkeys.push({ ...passkey, createdAt: now, lastUsedAt: now });
      user.invite = null;
      user.lastLoginAt = now;
      return user;
    });
  }

  recordLogin(id: string, credentialId: string, counter: number): Promise<StoredUser> {
    return this.mutate((users) => {
      const user = findOrThrow(users, id);
      const now = new Date().toISOString();
      const passkey = user.passkeys.find((p) => p.id === credentialId);
      if (passkey) {
        passkey.counter = counter;
        passkey.lastUsedAt = now;
      }
      user.lastLoginAt = now;
      return user;
    });
  }

  removePasskey(id: string, credentialId: string): Promise<StoredUser> {
    return this.mutate((users) => {
      const user = findOrThrow(users, id);
      const before = user.passkeys.length;
      user.passkeys = user.passkeys.filter((p) => p.id !== credentialId);
      if (user.passkeys.length === before) throw new NotFoundException('Passkey not found');
      return user;
    });
  }

  /** Ends every session of the user. */
  signOutEverywhere(id: string): Promise<StoredUser> {
    return this.mutate((users) => {
      const user = findOrThrow(users, id);
      user.sessionVersion += 1;
      return user;
    });
  }

  delete(id: string): Promise<void> {
    return this.mutate((users) => {
      const pos = users.findIndex((u) => u.id === id);
      if (pos === -1) throw new NotFoundException('User not found');
      users.splice(pos, 1);
    });
  }

  toView(user: StoredUser): UserView {
    return {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
      invite: user.invite
        ? {
            createdAt: user.invite.createdAt,
            expiresAt: user.invite.expiresAt,
            expired: Date.parse(user.invite.expiresAt) <= Date.now(),
          }
        : null,
      passkeys: user.passkeys.map(({ id, backedUp, createdAt, lastUsedAt }) => ({ id, backedUp, createdAt, lastUsedAt })),
    };
  }

  // ---------------------------------------------------------------------------

  private newInvite(token: string): StoredUser['invite'] {
    const now = Date.now();
    return {
      tokenHash: hashToken(token),
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + this.config.inviteTtlMs).toISOString(),
    };
  }

  private async load(): Promise<StoredUser[]> {
    if (this.cache) return this.cache;
    try {
      const parsed = JSON.parse(await fs.readFile(this.file, 'utf8'));
      this.cache = Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
    } catch (err) {
      if (!isNotFound(err)) {
        // Never start with an empty user list over an unreadable file: that would lock everyone out
        // and the next write would destroy the accounts.
        this.logger.error(`Cannot read ${this.file}: ${String(err)}`);
        throw err;
      }
      this.cache = [];
    }
    return this.cache;
  }

  /** Applies a change to a copy of the user list, writes it, and only then makes it current. */
  private mutate<T>(change: (users: StoredUser[]) => T): Promise<T> {
    return this.queue.run(async () => {
      const users = structuredClone(await this.load());
      const result = change(users);
      await fs.mkdir(path.dirname(this.file), { recursive: true });
      await atomicWrite(this.file, JSON.stringify(users, null, 2) + '\n', 0o600);
      this.cache = users;
      return result instanceof Object ? structuredClone(result) : result;
    });
  }
}

function newToken(): string {
  return randomBytes(32).toString('base64url');
}

function findOrThrow(users: StoredUser[], id: string): StoredUser {
  const user = users.find((u) => u.id === id);
  if (!user) throw new NotFoundException('User not found');
  return user;
}
