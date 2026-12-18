import { useCallback, useEffect, useState } from 'react';
import { authApi } from '../api/auth.js';
import { IS_ADMIN, SESSION_EXPIRED_EVENT } from '../api/client.js';
import { clearAllBackups } from '../utils/localBackup.js';

/**
 * The signed-in account. `undefined` while loading, `null` when signed out.
 * The admin area does not use sessions (Basic Auth protects it), so it is always "signed in".
 */
export function useSession() {
  const [user, setUser] = useState(IS_ADMIN ? { admin: true } : undefined);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    if (IS_ADMIN) return;
    try {
      setError(null);
      setUser(await authApi.me());
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [refresh]);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearAllBackups();
      setUser(null);
      window.location.hash = '/';
    }
  }, []);

  return { user, setUser, signOut, error, retry: refresh };
}
