export const AUTH_CONFIG = Symbol('AUTH_CONFIG');

export interface AuthOptions {
  /**
   * Origins the browser shows when people sign in, e.g. `https://flow.example.com`.
   * Passkeys are bound to this domain: changing it later invalidates existing passkeys.
   */
  origins?: string[];
  /** WebAuthn relying-party id. Defaults to the host name of the first origin. */
  rpID?: string;
  /** Name shown by the passkey dialog. */
  rpName?: string;
  /** Secret that signs session cookies. Defaults to a random one stored in the data directory. */
  sessionSecret?: string;
  sessionTtlDays?: number;
  inviteTtlHours?: number;
}

export interface AuthConfig {
  origins: string[];
  rpID: string;
  rpName: string;
  sessionSecret?: string;
  sessionTtlMs: number;
  inviteTtlMs: number;
}

export const DEFAULT_ORIGINS = ['http://localhost:5173', 'http://localhost:3000'];

export function resolveAuthConfig(options: AuthOptions = {}): AuthConfig {
  const origins = (options.origins?.length ? options.origins : DEFAULT_ORIGINS).map((o) => new URL(o).origin);
  return {
    origins,
    rpID: options.rpID || new URL(origins[0]).hostname,
    rpName: options.rpName || 'FlowSketch',
    sessionSecret: options.sessionSecret || undefined,
    sessionTtlMs: (options.sessionTtlDays ?? 30) * 24 * 3600 * 1000,
    inviteTtlMs: (options.inviteTtlHours ?? 7 * 24) * 3600 * 1000,
  };
}
