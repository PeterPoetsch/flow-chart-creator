/** Passkey sign-in and invites. No passwords, no emails: the admin hands out invite links. */
import { startAuthentication, startRegistration, WebAuthnError } from '@simplewebauthn/browser';
import { request } from './client.js';

const BASE = '/api/auth';

export const authApi = {
  /** The signed-in account, or null. */
  async me() {
    try {
      return await request(`${BASE}/me`, { quiet401: true });
    } catch (e) {
      if (e.status === 401) return null;
      throw e;
    }
  },

  invite: (token) => request(`${BASE}/invite/${encodeURIComponent(token)}`),

  /** Creates a passkey with an invite token and signs in. */
  async register(token) {
    const { flowId, options } = await request(`${BASE}/register/options`, { method: 'POST', body: { token } });
    const response = await runCeremony(() => startRegistration({ optionsJSON: options }));
    return request(`${BASE}/register/verify`, { method: 'POST', body: { token, flowId, response } });
  },

  /** Signs in with any passkey registered on this site (the browser lets the user pick). */
  async login() {
    const { flowId, options } = await request(`${BASE}/login/options`, { method: 'POST' });
    const response = await runCeremony(() => startAuthentication({ optionsJSON: options }));
    return request(`${BASE}/login/verify`, { method: 'POST', body: { flowId, response }, quiet401: true });
  },

  logout: () => request(`${BASE}/logout`, { method: 'POST' }),
};

/** Error raised when the user closes the passkey dialog: not worth an error message. */
export class PasskeyCancelled extends Error {}

async function runCeremony(ceremony) {
  try {
    return await ceremony();
  } catch (e) {
    if (e?.name === 'NotAllowedError' || e?.code === 'ERROR_CEREMONY_ABORTED') throw new PasskeyCancelled();
    if (e instanceof WebAuthnError && e.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') {
      throw new Error('This device already has a passkey for your account. Sign in instead.');
    }
    throw new Error(e?.message || 'The passkey dialog failed. Please try again.');
  }
}
