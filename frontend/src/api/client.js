/** Shared fetch wrapper for the FlowSketch API. */

/** The admin area is the same app served at /admin/ (behind Basic Auth); it talks to /admin/api. */
export const IS_ADMIN = typeof window !== 'undefined' && /^\/admin(\/|$)/.test(window.location.pathname);

/** Fired when the session has ended (401 outside the admin area); the app then shows the sign-in screen. */
export const SESSION_EXPIRED_EVENT = 'flowsketch:session-expired';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function request(path, { method = 'GET', body, keepalive = false, quiet401 = false } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      keepalive,
      credentials: 'same-origin',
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
    if (res.status === 401 && !IS_ADMIN && !quiet401) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    throw new ApiError(data?.message ?? `Request failed (${res.status})`, res.status);
  }
  return data;
}
