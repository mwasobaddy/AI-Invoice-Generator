import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { toast } from 'react-hot-toast';

import AuthLayout from '../../components/auth/AuthLayout';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import axiosInstance from '../../utils/axiosinstance';
import { API_BASE_URL, API_PATHS } from '../../utils/apiPaths';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN_SECONDS = 60;
const CONFIRMATION_COPY = "If an account exists for that email, we've sent a password reset link. Check your inbox and spam.";

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const { loading, run } = useAsyncAction();
  const [sent, setSent] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setCooldown((remaining) => (remaining <= 1 ? 0 : remaining - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const sendResetLink = async (e) => {
    e?.preventDefault();
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setFieldError('Enter a valid email address.');
      return;
    }
    if (loading || cooldown > 0) return;

    setFieldError('');
    try {
      await run(async (signal) => {
        await axiosInstance.post(
          `${API_BASE_URL}/${API_PATHS.AUTH.FORGOT_PASSWORD}`,
          { email: trimmed },
          { skipAuthRedirect: true, signal }
        );
        setSent(true);
        setCooldown(RESEND_COOLDOWN_SECONDS);
      });
    } catch {
      toast.error('We could not send the reset link right now. Please try again.');
    }
  };

  if (sent) {
    return (
      <AuthLayout
        title="Check your inbox"
        subtitle="We've sent your reset link."
        footer={
          <Link to="/auth/login" className="inline-flex items-center gap-1.5 font-semibold text-blue-900 hover:text-blue-700 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to sign in
          </Link>
        }
      >
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5" role="status">
          <CheckCircle2 className="h-7 w-7 text-emerald-600" aria-hidden="true" />
          <p className="mt-3 text-sm leading-relaxed text-blue-900">{CONFIRMATION_COPY}</p>
        </div>

        <button
          type="button"
          onClick={sendResetLink}
          disabled={loading || cooldown > 0}
          className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-blue-900 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-900 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend link'}
        </button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a link to set a new password."
      footer={
        <Link to="/auth/login" className="inline-flex items-center gap-1.5 font-semibold text-blue-900 hover:text-blue-700 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={sendResetLink} noValidate className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold text-blue-900">
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setFieldError(''); }}
              placeholder="you@example.com"
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? 'email-error' : undefined}
              className={`h-12 w-full rounded-lg border bg-white pl-11 pr-4 text-[15px] text-blue-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                fieldError
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
                  : 'border-slate-200 focus:border-blue-900 focus:ring-blue-900/15'
              }`}
            />
          </div>
          {fieldError && <p id="email-error" className="mt-2 text-xs text-red-600">{fieldError}</p>}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-base font-bold text-blue-950 shadow-sm transition-colors hover:bg-[#e8851c] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : 'Send reset link'}
        </button>
      </form>
    </AuthLayout>
  );
};

export default ForgotPassword;
