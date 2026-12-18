import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useEffect, useState } from 'react';
import { authApi, PasskeyCancelled } from '../../api/auth.js';
import AuthLayout, { AuthError } from './AuthLayout.jsx';

export default function LoginScreen({ onSignedIn, theme, onToggleTheme }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const supported = browserSupportsWebAuthn();

  useEffect(() => {
    document.title = 'Sign in · FlowSketch';
  }, []);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await authApi.login());
    } catch (e) {
      if (!(e instanceof PasskeyCancelled)) setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Use the passkey you created for FlowSketch: Touch ID, Face ID, Windows Hello, your phone or a security key."
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      <button type="button" className="btn btn-primary h-10 w-full justify-center" onClick={signIn} disabled={busy || !supported}>
        {busy ? 'Waiting for your passkey…' : 'Sign in with passkey'}
      </button>
      {!supported ? <AuthError>This browser does not support passkeys. Please use a current browser.</AuthError> : null}
      <AuthError>{error}</AuthError>
      <p className="mt-6 text-xs text-muted">
        No account yet, or a new device? Ask your admin for an invite link. Open it on the device you want to use.
      </p>
    </AuthLayout>
  );
}
