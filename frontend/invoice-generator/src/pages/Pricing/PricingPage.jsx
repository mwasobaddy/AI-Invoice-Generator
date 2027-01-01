import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'react-hot-toast';

import { BrandMark } from '../../components/auth/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import axiosInstance from '../../utils/axiosinstance';
import { API_BASE_URL, API_PATHS } from '../../utils/apiPaths';

const SUBSCRIPTIONS_UNAVAILABLE = "Subscriptions aren't enabled yet — contact us to upgrade";

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    period: '/mo',
    description: 'Everything you need to get started with clean, professional invoices.',
    features: [
      '5 invoices/month',
      '1 recurring schedule',
      '3 AI requests/month',
      'Shareable invoice links',
      '"Created with AI Invoice App" branding',
    ],
    cta: 'Get started free',
    popular: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$9',
    period: '/mo',
    description: 'For freelancers and small teams who want to send more and grow faster.',
    features: [
      'Unlimited invoices',
      '100 AI requests/month',
      'Remove branding',
      'Email invoices to clients',
      'Free AI insights & automated overdue reminders',
      '5 recurring schedules',
    ],
    cta: 'Upgrade to Pro',
    popular: true,
  },
  {
    id: 'business',
    name: 'Business',
    price: '$29',
    period: '/mo',
    description: 'For growing businesses that need unlimited AI and priority support.',
    features: [
      'Everything in Pro',
      'Unlimited AI requests',
      'Priority support',
      'Online payments for your clients',
    ],
    cta: 'Upgrade to Business',
    popular: false,
  },
];

const PricingPage = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { loading, run } = useAsyncAction();
  const [selectedPlan, setSelectedPlan] = useState('');

  const handleSelectPlan = async (planId) => {
    if (loading) return;

    if (!isAuthenticated) {
      navigate('/auth/login');
      return;
    }

    if (planId === 'free') {
      navigate('/dashboard');
      return;
    }

    setSelectedPlan(planId);
    try {
      await run(async (signal) => {
        const { data } = await axiosInstance.post(
          `${API_BASE_URL}/${API_PATHS.BILLING.CHECKOUT}`,
          { plan: planId },
          { signal }
        );

        if (data?.url) {
          window.location.assign(data.url);
        } else {
          toast.error('Checkout could not be started. Please try again.');
        }
      });
    } catch (error) {
      if (error?.response?.status === 503) {
        toast.error(SUBSCRIPTIONS_UNAVAILABLE);
      } else {
        toast.error(error?.response?.data?.message || 'Checkout could not be started. Please try again.');
      }
    } finally {
      setSelectedPlan('');
    }
  };

  return (
    <div className="min-h-screen bg-[#fcfbfc] font-display">
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-900 transition-colors hover:text-blue-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
          <Link to="/" className="inline-flex items-center gap-2.5">
            <BrandMark compact />
            <span className="text-base font-bold tracking-tight text-blue-900">AI Invoice App</span>
          </Link>
        </div>

        <div className="mx-auto mt-12 max-w-2xl text-center sm:mt-14">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF9324]/15 px-3.5 py-1 text-xs font-bold tracking-wide text-blue-950">
            <Sparkles className="h-3.5 w-3.5 text-[#FF9324]" aria-hidden="true" />
            Simple, transparent pricing
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-blue-900 sm:text-5xl">
            Choose the plan that fits your business
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-500">
            Start free, upgrade whenever you are ready. No hidden fees, cancel anytime.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3 md:items-stretch">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col rounded-2xl bg-white p-7 transition-shadow sm:p-8 ${
                plan.popular
                  ? 'border-2 border-[#FF9324] shadow-xl ring-4 ring-[#FF9324]/10'
                  : 'border border-slate-200 shadow-sm hover:shadow-md'
              }`}
            >
              {plan.popular && (
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-[#FF9324] px-3.5 py-1 text-xs font-bold tracking-wide text-blue-950 shadow-sm">
                  Most popular
                </span>
              )}

              <div>
                <h2 className="text-xl font-bold text-blue-900">{plan.name}</h2>
                <p className="mt-2 min-h-[42px] text-sm leading-relaxed text-slate-500">
                  {plan.description}
                </p>
              </div>

              <div className="mt-6 flex items-baseline gap-1">
                <span className="text-4xl font-bold tracking-tight text-blue-900">{plan.price}</span>
                <span className="text-sm font-medium text-slate-500">{plan.period}</span>
              </div>

              <ul className="mt-7 flex-1 space-y-3.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm text-slate-700">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FF9324]/15">
                      <Check className="h-3.5 w-3.5 text-[#FF9324]" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => handleSelectPlan(plan.id)}
                disabled={loading}
                className={`mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                  plan.popular
                    ? 'bg-primary text-blue-950 shadow-sm hover:bg-[#e8851c] focus:ring-primary'
                    : 'border border-slate-200 bg-white text-blue-900 hover:bg-slate-50 focus:ring-blue-900'
                }`}
              >
                {loading && selectedPlan === plan.id ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <>
                    {plan.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-10 text-center text-sm text-slate-500">
          Questions about plans?{' '}
          <Link to="/contact" className="font-semibold text-blue-900 hover:text-blue-700 hover:underline">
            Contact us
          </Link>
        </p>
      </div>
    </div>
  );
};

export default PricingPage;
