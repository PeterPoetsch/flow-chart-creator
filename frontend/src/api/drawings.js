/** Thin client for the drawings API: your own drawings, or every drawing in the admin area. */
import { IS_ADMIN, request } from './client.js';

export { ApiError } from './client.js';

const BASE = IS_ADMIN ? '/admin/api/drawings' : '/api/drawings';

export const drawingsApi = {
  list: () => request(BASE),
  get: (id) => request(`${BASE}/${encodeURIComponent(id)}`),
  create: (body = {}) => request(BASE, { method: 'POST', body }),
  save: (id, body, { keepalive = false } = {}) =>
    request(`${BASE}/${encodeURIComponent(id)}`, { method: 'PUT', body, keepalive }),
  rename: (id, name) => request(`${BASE}/${encodeURIComponent(id)}`, { method: 'PATCH', body: { name } }),
  duplicate: (id) => request(`${BASE}/${encodeURIComponent(id)}/duplicate`, { method: 'POST' }),
  remove: (id) => request(`${BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  /** Admin only. `ownerId` null keeps the drawing for the admin. */
  transfer: (id, ownerId) => request(`${BASE}/${encodeURIComponent(id)}/owner`, { method: 'POST', body: { ownerId } }),
};
