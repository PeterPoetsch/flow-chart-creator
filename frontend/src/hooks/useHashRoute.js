import { useEffect, useState } from 'react';

/**
 * `#/` → library, `#/d/<id>` → editor, `#/invite/<token>` → create a passkey,
 * `#/users` → account management (admin area). Hash routing keeps static serving trivial.
 */
export function parseHash(hash) {
  const value = hash ?? '';
  const drawing = /^#\/d\/([^/?#]+)/.exec(value);
  if (drawing) return { screen: 'editor', id: decodeURIComponent(drawing[1]) };
  const invite = /^#\/invite\/([^/?#]+)/.exec(value);
  if (invite) return { screen: 'invite', token: decodeURIComponent(invite[1]) };
  if (/^#\/users\/?$/.test(value)) return { screen: 'users' };
  return { screen: 'library' };
}

export function useHashRoute() {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(path) {
  window.location.hash = path;
}
