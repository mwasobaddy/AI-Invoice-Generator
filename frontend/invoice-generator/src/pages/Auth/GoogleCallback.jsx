import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';

import AuthLayout from '../../components/auth/AuthLayout';
import axiosInstance from '../../utils/axiosinstance';
import { API_BASE_URL, API_PATHS } from '../../utils/apiPaths';
import { useAuth } from '../../context/AuthContext';
import { getSafeRedirectPath } from '../../utils/authRedirect';

const decodeJwtPayload = (token) => {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
};

const GoogleCallback = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const ran = useRef(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const params = new URLSearchParams(window.location.hash.replace(/^#/, '') || window.location.search.replace(/^\?/, ''));
    const storedRaw = sessionStorage.getItem('googleOAuthState');
    sessionStorage.removeItem('googleOAuthState');
    sessionStorage.removeItem('authReturnTo');

    let stored = null;
    try { stored = storedRaw ? JSON.parse(storedRaw) : null; } catch { /* ignore */ }

    const fail = (message) => {
      setError(message);
    };

    if (params.get('error')) {
      fail('Google sign-in was cancelled or denied. Please try again.');
      return;
    }

    const idToken = params.get('id_token');
    const state = params.get('state');
    if (!idToken || !state || !stored || state !== stored.state) {
      fail('We could not verify your Google sign-in request. Please try again.');
      return;
    }

    const payload = decodeJwtPayload(idToken);
    if (!payload || (stored.nonce && payload.nonce !== stored.nonce)) {
      fail('Your Google sign-in session expired or could not be verified. Please try again.');
      return;
    }

    (async () => {
      try {
        const { data } = await axiosInstance.post(
          `${API_BASE_URL}/${API_PATHS.AUTH.GOOGLE}`,
          { credential: idToken },
          { skipAuthRedirect: true }
        );
        if (!data?.token) throw new Error('Missing authentication token');
        await login(data.user || data, data.token);
        const target = getSafeRedirectPath(stored.returnTo || '/dashboard');
        navigate(target, { replace: true });
      } catch {
        fail('Google sign-in failed. Please try again or use your email and password.');
      }
    })();
  }, [login, navigate]);

  if (error) {
    return (
      <AuthLayout
        title="Sign-in unavailable"
        subtitle="We couldn't complete Google sign-in."
        footer={
          <Link to="/auth/login" className="inline-flex items-center gap-1.5 font-semibold text-blue-900 hover:text-blue-700 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to sign in
          </Link>
        }
      >
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5">
          <AlertCircle className="h-7 w-7 text-red-600" aria-hidden="true" />
          <p className="mt-3 text-sm leading-relaxed text-red-800">{error}</p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Signing you in" subtitle="Completing Google sign-in…">
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-5 text-sm text-blue-900" role="status">
        <Loader2 className="h-5 w-5 animate-spin text-blue-900" aria-hidden="true" />
        Please wait while we verify your Google account.
      </div>
    </AuthLayout>
  );
};

export default GoogleCallback;
