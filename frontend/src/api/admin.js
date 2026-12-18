/** Account management for the admin area (/admin/, behind Basic Auth). */
import { request } from './client.js';

const BASE = '/admin/api/users';

export const adminApi = {
  listUsers: () => request(BASE),
  /** Returns `{ user, inviteToken }`; the token is shown once. */
  createUser: (email) => request(BASE, { method: 'POST', body: { email } }),
  reinvite: (id) => request(`${BASE}/${encodeURIComponent(id)}/invite`, { method: 'POST' }),
  signOutEverywhere: (id) => request(`${BASE}/${encodeURIComponent(id)}/sign-out`, { method: 'POST' }),
  removePasskey: (id, credentialId) =>
    request(`${BASE}/${encodeURIComponent(id)}/passkeys/${encodeURIComponent(credentialId)}`, { method: 'DELETE' }),
  deleteUser: (id) => request(`${BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

/** The link the user opens to create their passkey. */
export function inviteLink(token) {
  return `${window.location.origin}/#/invite/${encodeURIComponent(token)}`;
}
