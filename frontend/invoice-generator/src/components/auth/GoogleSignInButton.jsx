import { useState } from 'react';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

const GoogleIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.87c2.26-2.08 3.55-5.15 3.55-8.87z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.94-2.91l-3.87-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z" />
    <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
  </svg>
);

const randomString = () => {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

const GoogleSignInButton = ({ label = 'Continue with Google', onSuccess }) => {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const [redirecting, setRedirecting] = useState(false);

  if (!clientId) return null;

  const handleClick = () => {
    // Top-level OAuth redirect (no popup or One Tap) so browser popup blockers
    // and third-party cookie restrictions cannot interfere.
    const state = randomString();
    const nonce = randomString();
    const returnTo = window.location.pathname.startsWith('/auth/')
      ? (sessionStorage.getItem('authReturnTo') || '/dashboard')
      : window.location.pathname;

    sessionStorage.setItem('googleOAuthState', JSON.stringify({ state, nonce, returnTo }));

    const redirectUri = `${window.location.origin}/auth/google-callback`;
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'id_token',
      scope: 'openid email profile',
      nonce,
      state,
      prompt: 'select_account',
    });

    setRedirecting(true);
    window.location.assign(`${GOOGLE_AUTH_URL}?${params.toString()}`);
    if (onSuccess) onSuccess();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={redirecting}
      className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <GoogleIcon />
      <span>{redirecting ? 'Redirecting to Google…' : label}</span>
    </button>
  );
};

export default GoogleSignInButton;
