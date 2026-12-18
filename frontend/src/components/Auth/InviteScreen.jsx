import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useEffect, useState } from 'react';
import { authApi, PasskeyCancelled } from '../../api/auth.js';
import { navigate } from '../../hooks/useHashRoute.js';
import AuthLayout, { AuthError } from './AuthLayout.jsx';

/** Opened from the admin's invite link: creates a passkey for the invited email and signs in. */
export default function InviteScreen({ token, onSignedIn, theme, onToggleTheme }) {
  const [invite, setInvite] = useState(undefined);
  const [loadError, setLoadError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const supported = browserSupportsWebAuthn();

  useEffect(() => {
    document.title = 'Create your passkey · FlowSketch';
    authApi
      .invite(token)
      .then(setInvite)
      .catch((e) => setLoadError(e.message));
  }, [token]);

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const user = await authApi.register(token);
      navigate('/');
      onSignedIn(user);
    } catch (e) {
      if (!(e instanceof PasskeyCancelled)) setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loadError) {
    return (
      <AuthLayout title="Invite link not valid" theme={theme} onToggleTheme={onToggleTheme}>
        <AuthError>{loadError}</AuthError>
        <button type="button" className="btn mt-5 w-full justify-center" onClick={() => navigate('/')}>
          Go to sign in
        </button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={invite?.hasPasskeys ? 'Add a passkey' : 'Welcome to FlowSketch'}
      subtitle={
        invite ? (
          <>
            {invite.hasPasskeys ? 'Add a passkey on this device for ' : 'Create a passkey to sign in as '}
            <strong className="text-ink">{invite.email}</strong>. You won’t need a password.
          </>
        ) : (
          'Checking your invite…'
        )
      }
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      <button
        type="button"
        className="btn btn-primary h-10 w-full justify-center"
        onClick={create}
        disabled={!invite || busy || !supported}
      >
        {busy ? 'Waiting for your device…' : 'Create passkey'}
      </button>
      {!supported ? <AuthError>This browser does not support passkeys. Please use a current browser.</AuthError> : null}
      <AuthError>{error}</AuthError>
      <p className="mt-6 text-xs text-muted">
        Your device stores the passkey and unlocks it with your fingerprint, face or screen lock. The invite link works
        once.
      </p>
    </AuthLayout>
  );
}
