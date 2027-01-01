import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Mail, Lock, ArrowRight } from 'lucide-react';
import { toast } from 'react-hot-toast';

import AuthLayout from '../../components/auth/AuthLayout';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import { useAuth } from '../../context/AuthContext';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import axiosInstance from '../../utils/axiosinstance';
import { API_BASE_URL, API_PATHS } from '../../utils/apiPaths';
import { getSafeRedirectPath } from '../../utils/authRedirect';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REMEMBERED_EMAIL_KEY = 'rememberedEmail';

const inputClasses = 'h-12 w-full rounded-lg border border-slate-200 bg-white pl-11 pr-4 text-[15px] text-blue-900 placeholder:text-slate-400 transition-colors focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15';
const passwordInputClasses = 'h-12 w-full rounded-lg border border-slate-200 bg-white pl-11 pr-12 text-[15px] text-blue-900 placeholder:text-slate-400 transition-colors focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15';

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const googleEnabled = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { loading, run } = useAsyncAction();
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    try {
      const remembered = localStorage.getItem(REMEMBERED_EMAIL_KEY);
      if (remembered) {
        setEmail(remembered);
        setRememberMe(true);
      }
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const validate = () => {
    const next = {};
    if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Enter your password.';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || !validate()) return;

    setError('');
    try {
      await run(async (signal) => {
        const { data } = await axiosInstance.post(
          `${API_BASE_URL}/${API_PATHS.AUTH.LOGIN}`,
          { email: email.trim(), password },
          { skipAuthRedirect: true, signal }
        );

        if (!data?.token) throw new Error('Missing authentication token');
        await login(data.user || data, data.token);

        try {
          if (rememberMe) localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
          else localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        } catch {
          // Ignore storage access errors.
        }

        toast.success('Welcome back');
        navigate(getSafeRedirectPath(location.state?.from), { replace: true });
      });
    } catch {
      setError('Incorrect email or password.');
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to manage your invoices and payments."
      footer={
        <>
          New here?{' '}
          <Link to="/auth/signup" className="font-semibold text-blue-900 hover:text-blue-700 hover:underline">
            Create account
          </Link>
        </>
      }
    >
      {googleEnabled && (
        <>
          <GoogleSignInButton />
          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">or</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
              autoComplete="username"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setFieldErrors((prev) => ({ ...prev, email: '' })); setError(''); }}
              placeholder="you@example.com"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'email-error' : undefined}
              className={`${inputClasses} ${fieldErrors.email ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : ''}`}
            />
          </div>
          {fieldErrors.email && <p id="email-error" className="mt-2 text-xs text-red-600">{fieldErrors.email}</p>}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <label htmlFor="password" className="block text-sm font-semibold text-blue-900">
              Password
            </label>
            <Link to="/auth/forgot-password" className="text-xs font-semibold text-blue-900 hover:text-blue-700 hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setFieldErrors((prev) => ({ ...prev, password: '' })); setError(''); }}
              placeholder="Enter your password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'password-error' : undefined}
              className={`${passwordInputClasses} ${fieldErrors.password ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : ''}`}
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
          {fieldErrors.password && <p id="password-error" className="mt-2 text-xs text-red-600">{fieldErrors.password}</p>}
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900"
          />
          Remember me
        </label>

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <p>{error}</p>
            <Link to="/auth/forgot-password" className="mt-1 inline-block font-semibold underline hover:text-red-800">
              Reset your password
            </Link>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-base font-bold text-blue-950 shadow-sm transition-colors hover:bg-[#e8851c] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : (
            <>
              Sign in
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
};

export default Login;
