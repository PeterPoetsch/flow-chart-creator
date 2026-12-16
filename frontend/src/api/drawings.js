/** Thin client for the FlowSketch drawings API. */
const BASE = '/api/drawings';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, keepalive = false } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      keepalive,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check that the FlowSketch backend is running.', 0);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // non-JSON response (e.g. proxy error page)
  }
  if (!res.ok) {
    throw new ApiError(data?.message ?? `Request failed (${res.status})`, res.status);
  }
  return data;
}

export const drawingsApi = {
  list: () => request(BASE),
  get: (id) => request(`${BASE}/${encodeURIComponent(id)}`),
  create: (body = {}) => request(BASE, { method: 'POST', body }),
  save: (id, body, { keepalive = false } = {}) =>
    request(`${BASE}/${encodeURIComponent(id)}`, { method: 'PUT', body, keepalive }),
  rename: (id, name) => request(`${BASE}/${encodeURIComponent(id)}`, { method: 'PATCH', body: { name } }),
  duplicate: (id) => request(`${BASE}/${encodeURIComponent(id)}/duplicate`, { method: 'POST' }),
  remove: (id) => request(`${BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
