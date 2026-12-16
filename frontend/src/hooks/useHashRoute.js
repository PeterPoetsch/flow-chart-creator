import { useEffect, useState } from 'react';

/** `#/` → library, `#/d/<id>` → editor. Hash routing keeps static serving trivial. */
export function parseHash(hash) {
  const match = /^#\/d\/([^/?#]+)/.exec(hash ?? '');
  return match ? { screen: 'editor', id: decodeURIComponent(match[1]) } : { screen: 'library' };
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
