import { BadRequestException, Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { randomUUID } from 'node:crypto';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';
import { UsersService, type StoredUser } from './users.service.js';

const FLOW_TTL_MS = 5 * 60 * 1000;
const MAX_FLOWS = 10_000;

interface Flow {
  kind: 'register' | 'login';
  challenge: string;
  userId?: string;
  expiresAt: number;
}

/**
 * The two WebAuthn ceremonies. Each starts with `options` (a challenge, remembered here
 * for five minutes under a one-time flow id) and ends with `verify`.
 * Challenges live in memory, so run a single server process (as the PM2 config does).
 */
@Injectable()
export class PasskeyService {
  private readonly logger = new Logger(PasskeyService.name);
  private readonly flows = new Map<string, Flow>();

  constructor(
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
    private readonly users: UsersService,
  ) {}

  async registrationOptions(
    inviteToken: string,
  ): Promise<{ flowId: string; options: PublicKeyCredentialCreationOptionsJSON }> {
    const user = await this.userForInvite(inviteToken);
    const options = await generateRegistrationOptions({
      rpName: this.config.rpName,
      rpID: this.config.rpID,
      userName: user.email,
      userDisplayName: user.email,
      userID: new TextEncoder().encode(user.id),
      attestationType: 'none',
      excludeCredentials: user.passkeys.map((p) => ({ id: p.id, transports: p.transports })),
      // Discoverable credentials let people sign in without typing their email.
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    });
    return { flowId: this.startFlow({ kind: 'register', challenge: options.challenge, userId: user.id }), options };
  }

  async verifyRegistration(inviteToken: string, flowId: string, response: RegistrationResponseJSON): Promise<StoredUser> {
    const flow = this.takeFlow(flowId, 'register');
    const user = await this.userForInvite(inviteToken);
    if (flow.userId !== user.id) throw new BadRequestException('This sign-up request has expired. Please try again.');

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: flow.challenge,
        expectedOrigin: this.config.origins,
        expectedRPID: this.config.rpID,
        requireUserVerification: false,
      });
    } catch (err) {
      this.logger.warn(`Passkey registration rejected: ${String(err)}`);
      throw new BadRequestException('The passkey could not be verified. Please try again.');
    }
    if (!verification.verified) throw new BadRequestException('The passkey could not be verified. Please try again.');

    const { credential, credentialBackedUp } = verification.registrationInfo;
    return this.users.addPasskey(user.id, {
      id: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString('base64url'),
      counter: credential.counter,
      transports: credential.transports,
      backedUp: credentialBackedUp,
    });
  }

  async authenticationOptions(): Promise<{ flowId: string; options: PublicKeyCredentialRequestOptionsJSON }> {
    const options = await generateAuthenticationOptions({ rpID: this.config.rpID, userVerification: 'preferred' });
    return { flowId: this.startFlow({ kind: 'login', challenge: options.challenge }), options };
  }

  async verifyAuthentication(flowId: string, response: AuthenticationResponseJSON): Promise<StoredUser> {
    const flow = this.takeFlow(flowId, 'login');
    const found = typeof response?.id === 'string' ? await this.users.findByPasskey(response.id) : undefined;
    if (!found) throw new UnauthorizedException('This passkey is not registered here. Ask your admin for a new invite link.');

    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: flow.challenge,
        expectedOrigin: this.config.origins,
        expectedRPID: this.config.rpID,
        requireUserVerification: false,
        credential: {
          id: found.passkey.id,
          publicKey: new Uint8Array(Buffer.from(found.passkey.publicKey, 'base64url')),
          counter: found.passkey.counter,
          transports: found.passkey.transports,
        },
      });
    } catch (err) {
      this.logger.warn(`Passkey sign-in rejected: ${String(err)}`);
      throw new UnauthorizedException('Sign-in failed. Please try again.');
    }
    if (!verification.verified) throw new UnauthorizedException('Sign-in failed. Please try again.');
    return this.users.recordLogin(found.user.id, found.passkey.id, verification.authenticationInfo.newCounter);
  }

  private async userForInvite(token: string): Promise<StoredUser> {
    const user = await this.users.findByInviteToken(token);
    if (!user) throw new BadRequestException('This invite link is invalid or has expired. Ask your admin for a new one.');
    return user;
  }

  private startFlow(flow: Omit<Flow, 'expiresAt'>): string {
    const now = Date.now();
    for (const [id, f] of this.flows) if (f.expiresAt <= now) this.flows.delete(id);
    if (this.flows.size >= MAX_FLOWS) throw new BadRequestException('Too many sign-in attempts. Please try again shortly.');
    const id = randomUUID();
    this.flows.set(id, { ...flow, expiresAt: now + FLOW_TTL_MS });
    return id;
  }

  /** Each challenge can be used once. */
  private takeFlow(flowId: string, kind: Flow['kind']): Flow {
    const flow = typeof flowId === 'string' ? this.flows.get(flowId) : undefined;
    if (flow) this.flows.delete(flowId);
    if (!flow || flow.kind !== kind || flow.expiresAt <= Date.now()) {
      throw new BadRequestException('This request has expired. Please try again.');
    }
    return flow;
  }
}
