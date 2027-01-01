import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Lock, AlertCircle } from 'lucide-react';

import AuthLayout from '../../components/auth/AuthLayout';
import PasswordStrength from '../../components/auth/PasswordStrength';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import axiosInstance from '../../utils/axiosinstance';
import { API_BASE_URL, API_PATHS } from '../../utils/apiPaths';

const MIN_PASSWORD_LENGTH = 12;
const INVALID_LINK_MESSAGE = 'This password reset link is invalid or has expired. Request a new link to continue.';

const extractResetToken = (hash = '', search = '') => {
  const rawHash = hash.startsWith('#') ? hash.slice(1) : hash;
  const hashQuery = rawHash.includes('?') ? rawHash.slice(rawHash.indexOf('?') + 1) : rawHash;
  const fromHash = new URLSearchParams(hashQuery).get('token');
  if (fromHash) return fromHash;

  const rawSearch = search.startsWith('?') ? search.slice(1) : search;
  return new URLSearchParams(rawSearch).get('token') || '';
};

// Keep the reset token out of outbound Referer headers.
const useNoReferrer = () => {
  useEffect(() => {
    let meta = document.querySelector('meta[name="referrer"]');
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'referrer';
      document.head.appendChild(meta);
    }
    const previousContent = meta.getAttribute('content');
    meta.setAttribute('content', 'no-referrer');

    return () => {
      if (created) meta.remove();
      else if (previousContent === null) meta.removeAttribute('content');
      else meta.setAttribute('content', previousContent);
    };
  }, []);
};

const inputClasses = 'h-12 w-full rounded-lg border border-slate-200 bg-white pl-11 pr-12 text-[15px] text-blue-900 placeholder:text-slate-400 transition-colors focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15';

const ResetPassword = () => {
  useNoReferrer();
  const location = useLocation();
  const navigate = useNavigate();
  const token = extractResetToken(
    location.hash || (typeof window !== 'undefined' ? window.location.hash : ''),
    location.search || (typeof window !== 'undefined' ? window.location.search : '')
  );

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { loading, run } = useAsyncAction();
  const [success, setSuccess] = useState(false);
  const [invalidLink, setInvalidLink] = useState(!token);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const validate = () => {
    const next = {};
    if (password.length < MIN_PASSWORD_LENGTH) next.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    if (confirmPassword !== password) next.confirmPassword = 'Passwords do not match.';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || invalidLink || !validate()) return;

    setError('');
    try {
      await run(async (signal) => {
        await axiosInstance.post(
          `${API_BASE_URL}/${API_PATHS.AUTH.RESET_PASSWORD}`,
          { token, password },
          { skipAuthRedirect: true, signal }
        );
        setSuccess(true);
      });
    } catch {
      setInvalidLink(true);
      setError(INVALID_LINK_MESSAGE);
    }
  };

  if (success) {
    return (
      <AuthLayout
        title="Password updated"
        subtitle="Your new password is ready to use."
        footer={
          <Link to="/auth/login" className="inline-flex items-center gap-1.5 font-semibold text-blue-900 hover:text-blue-700 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to sign in
          </Link>
        }
      >
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5" role="status">
          <CheckCircle2 className="h-7 w-7 text-emerald-600" aria-hidden="true" />
          <p className="mt-3 text-sm leading-relaxed text-blue-900">
            Your password has been reset. Sign in with your new password to continue.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/auth/login', { replace: true })}
          className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-lg bg-primary px-4 text-base font-bold text-blue-950 shadow-sm transition-colors hover:bg-[#e8851c] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
        >
          Continue to sign in
        </button>
      </AuthLayout>
    );
  }

  if (invalidLink) {
    return (
      <AuthLayout
        title="Link unavailable"
        subtitle="We couldn't use this password reset link."
        footer={
          <Link to="/auth/login" className="inline-flex items-center gap-1.5 font-semibold text-blue-900 hover:text-blue-700 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to sign in
          </Link>
        }
      >
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5">
          <AlertCircle className="h-7 w-7 text-red-600" aria-hidden="true" />
          <p className="mt-3 text-sm leading-relaxed text-red-800">{error || INVALID_LINK_MESSAGE}</p>
        </div>
        <Link
          to="/auth/forgot-password"
          className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-lg bg-primary px-4 text-base font-bold text-blue-950 shadow-sm transition-colors hover:bg-[#e8851c] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
        >
          Request a new link
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password for your account."
      footer={
        <Link to="/auth/login" className="inline-flex items-center gap-1.5 font-semibold text-blue-900 hover:text-blue-700 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-semibold text-blue-900">
            New password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setFieldErrors((prev) => ({ ...prev, password: '' })); setError(''); }}
              placeholder="Enter a new password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'password-error' : undefined}
              className={`${inputClasses} ${fieldErrors.password ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : ''}`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:text-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <PasswordStrength password={password} minLength={MIN_PASSWORD_LENGTH} />
          {fieldErrors.password && <p id="password-error" className="mt-2 text-xs text-red-600">{fieldErrors.password}</p>}
        </div>

        <div>
          <label htmlFor="confirmPassword" className="mb-2 block text-sm font-semibold text-blue-900">
            Confirm new password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="confirmPassword"
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setFieldErrors((prev) => ({ ...prev, confirmPassword: '' })); setError(''); }}
              placeholder="Re-enter your new password"
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={fieldErrors.confirmPassword ? 'confirm-password-error' : undefined}
              className={`${inputClasses} ${fieldErrors.confirmPassword ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : ''}`}
            />
          </div>
          {fieldErrors.confirmPassword && <p id="confirm-password-error" className="mt-2 text-xs text-red-600">{fieldErrors.confirmPassword}</p>}
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-base font-bold text-blue-950 shadow-sm transition-colors hover:bg-[#e8851c] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : 'Reset password'}
        </button>
      </form>
    </AuthLayout>
  );
};

export default ResetPassword;
