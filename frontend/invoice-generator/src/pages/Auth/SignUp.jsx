import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Mail, Lock, User, ArrowRight } from 'lucide-react';
import { toast } from 'react-hot-toast';

import AuthLayout from '../../components/auth/AuthLayout';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import PasswordStrength from '../../components/auth/PasswordStrength';
import { useAuth } from '../../context/AuthContext';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import axiosInstance from '../../utils/axiosinstance';
import { API_BASE_URL, API_PATHS } from '../../utils/apiPaths';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 12;

const inputClasses = 'h-12 w-full rounded-lg border border-slate-200 bg-white pl-11 pr-4 text-[15px] text-blue-900 placeholder:text-slate-400 transition-colors focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15';
const passwordInputClasses = 'h-12 w-full rounded-lg border border-slate-200 bg-white pl-11 pr-12 text-[15px] text-blue-900 placeholder:text-slate-400 transition-colors focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15';

const SignUp = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const googleEnabled = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const { loading, run } = useAsyncAction();
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const updateField = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    setError('');
  };

  const validate = () => {
    const next = {};
    if (formData.name.trim().length < 2) next.name = 'Enter your full name.';
    if (!EMAIL_PATTERN.test(formData.email.trim())) next.email = 'Enter a valid work email address.';
    if (formData.password.length < MIN_PASSWORD_LENGTH) {
      next.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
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
          `${API_BASE_URL}/${API_PATHS.AUTH.REGISTER}`,
          {
            name: formData.name.trim(),
            email: formData.email.trim(),
            password: formData.password,
          },
          { skipAuthRedirect: true, signal }
        );

        if (!data?.token) throw new Error('Missing authentication token');
        await login(data.user || data, data.token);
        toast.success('Account created');
        navigate('/dashboard', { replace: true });
      });
    } catch (err) {
      const serverMessage = err.response?.data?.message;
      setError(
        serverMessage === 'User already exists'
          ? 'An account with this email already exists. Try signing in instead.'
          : serverMessage || 'We could not create your account. Please try again.'
      );
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start sending polished invoices in minutes."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/auth/login" className="font-semibold text-blue-900 hover:text-blue-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {googleEnabled && (
        <>
          <GoogleSignInButton label="Sign up with Google" />
          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">or</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="name" className="mb-2 block text-sm font-semibold text-blue-900">
            Full name
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              value={formData.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Alex Morgan"
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? 'name-error' : undefined}
              className={`${inputClasses} ${fieldErrors.name ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : ''}`}
            />
          </div>
          {fieldErrors.name && <p id="name-error" className="mt-2 text-xs text-red-600">{fieldErrors.name}</p>}
        </div>

        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold text-blue-900">
            Work email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={formData.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="alex@company.com"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'email-error' : undefined}
              className={`${inputClasses} ${fieldErrors.email ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : ''}`}
            />
          </div>
          {fieldErrors.email && <p id="email-error" className="mt-2 text-xs text-red-600">{fieldErrors.email}</p>}
        </div>

        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-semibold text-blue-900">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={formData.password}
              onChange={(e) => updateField('password', e.target.value)}
              placeholder="Create a password"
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
          <PasswordStrength password={formData.password} minLength={MIN_PASSWORD_LENGTH} />
          {fieldErrors.password && <p id="password-error" className="mt-2 text-xs text-red-600">{fieldErrors.password}</p>}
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
          {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : (
            <>
              Create account
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>

        <p className="text-center text-xs leading-relaxed text-slate-400">
          By creating an account, you agree to our Terms of Service and Privacy Policy.
        </p>
      </form>
    </AuthLayout>
  );
};

export default SignUp;
