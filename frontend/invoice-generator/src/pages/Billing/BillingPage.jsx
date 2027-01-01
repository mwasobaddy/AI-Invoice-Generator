import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, CheckCircle2, CreditCard, Infinity as InfinityIcon, Loader2, Sparkles, X } from 'lucide-react';
import { toast } from 'react-hot-toast';

import { useAuth } from '../../context/AuthContext';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import axiosInstance from '../../utils/axiosinstance';
import { API_BASE_URL, API_PATHS } from '../../utils/apiPaths';

const SUBSCRIPTIONS_UNAVAILABLE = "Subscriptions aren't enabled yet — contact us to upgrade";

const PLAN_DETAILS = {
  free: {
    label: 'Free plan',
    price: '$0/mo',
    invoicesLimit: 5,
    aiLimit: 3,
    features: ['5 invoices/month', '3 AI requests/month', 'Shareable invoice links', 'Created with AI Invoice App branding'],
  },
  pro: {
    label: 'Pro plan',
    price: '$9/mo',
    invoicesLimit: null,
    aiLimit: 100,
    features: ['Unlimited invoices', '100 AI requests/month', 'No branding', 'Email invoices to clients', '5 recurring schedules', 'Free AI insights & automated overdue reminders'],
  },
  business: {
    label: 'Business plan',
    price: '$29/mo',
    invoicesLimit: null,
    aiLimit: null,
    features: ['Everything in Pro', 'Unlimited AI requests', 'Priority support', 'Online payments for your clients'],
  },
};

const pickCount = (...values) => {
  for (const value of values) {
    if (value === undefined || value === null) continue;
    const number = Number(value);
    if (Number.isFinite(number)) return Math.max(0, number);
  }
  return 0;
};

const normalizeBilling = (data = {}, fallbackPlan = 'free') => {
  const rawPlan = String(data?.plan || fallbackPlan || 'free').toLowerCase();
  const plan = PLAN_DETAILS[rawPlan] ? rawPlan : 'free';
  const usage = data?.usage && typeof data.usage === 'object' ? data.usage : {};

  return {
    plan,
    invoicesUsed: pickCount(
      data?.invoicesUsed,
      data?.invoiceCount,
      usage.invoicesUsed,
      usage.invoices?.used,
      usage.invoices,
      data?.invoices?.used
    ),
    aiUsed: pickCount(
      data?.aiUsed,
      data?.aiCalls,
      data?.aiRequestsUsed,
      usage.aiCalls,
      usage.aiUsed,
      usage.aiRequests?.used,
      usage.aiRequests,
      data?.ai?.used
    ),
  };
};

const UsageMeter = ({ label, used, limit }) => {
  const unlimited = limit === null || limit === undefined;
  const percent = unlimited ? 100 : Math.min(100, Math.round((used / limit) * 100));
  const atLimit = !unlimited && used >= limit;

  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        {unlimited ? (
          <span className="inline-flex items-center gap-1 font-semibold text-blue-900">
            <InfinityIcon className="h-4 w-4 text-[#FF9324]" aria-hidden="true" />
            Unlimited
          </span>
        ) : (
          <span className={`font-semibold ${atLimit ? 'text-red-600' : 'text-blue-900'}`}>
            {used} / {limit}
          </span>
        )}
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all ${atLimit ? 'bg-red-500' : 'bg-[#FF9324]'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
};

const BillingPage = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { loading, run } = useAsyncAction();
  const [billing, setBilling] = useState(() => normalizeBilling({}, user?.plan));
  const [billingUnavailable, setBillingUnavailable] = useState(false);
  const [activeAction, setActiveAction] = useState('');

  const checkoutParam = searchParams.get('checkout');

  const fetchBilling = useCallback(async () => {
    try {
      const data = await run(async (signal) => {
        const response = await axiosInstance.get(
          `${API_BASE_URL}/${API_PATHS.BILLING.ME}`,
          { signal }
        );
        return response.data;
      });

      if (data) {
        setBilling(normalizeBilling(data, user?.plan));
        setBillingUnavailable(false);
      }
    } catch (error) {
      if (error?.response?.status === 503) {
        setBilling(normalizeBilling({}, user?.plan));
        setBillingUnavailable(true);
      } else {
        toast.error(error?.response?.data?.message || 'Could not load billing details.');
      }
    }
  }, [run, user?.plan]);

  useEffect(() => {
    fetchBilling();
  }, [fetchBilling]);

  const dismissBanner = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('checkout');
    setSearchParams(next, { replace: true });
  };

  const handleCheckout = async (plan) => {
    if (loading) return;
    setActiveAction(`checkout-${plan}`);
    try {
      await run(async (signal) => {
        const { data } = await axiosInstance.post(
          `${API_BASE_URL}/${API_PATHS.BILLING.CHECKOUT}`,
          { plan },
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
      setActiveAction('');
    }
  };

  const handleManageSubscription = async () => {
    if (loading) return;
    setActiveAction('portal');
    try {
      await run(async (signal) => {
        const { data } = await axiosInstance.post(
          `${API_BASE_URL}/${API_PATHS.BILLING.PORTAL}`,
          {},
          { signal }
        );
        if (data?.url) {
          window.location.assign(data.url);
        } else {
          toast.error('Billing portal could not be opened. Please try again.');
        }
      });
    } catch (error) {
      if (error?.response?.status === 503) {
        toast.error(SUBSCRIPTIONS_UNAVAILABLE);
      } else {
        toast.error(error?.response?.data?.message || 'Billing portal could not be opened. Please try again.');
      }
    } finally {
      setActiveAction('');
    }
  };

  const planDetails = PLAN_DETAILS[billing.plan] || PLAN_DETAILS.free;
  const isFreePlan = billing.plan === 'free';

  return (
    <div className="max-w-4xl mx-auto py-6 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-blue-900">Billing &amp; Usage</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your plan, track monthly usage, and update your subscription.
          </p>
        </div>
        <Link
          to="/pricing"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-900 hover:text-blue-700 hover:underline"
        >
          Compare plans
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {checkoutParam === 'success' && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold">Payment successful</p>
            <p className="mt-0.5 text-emerald-700">Your plan is now active. It may take a moment for your new limits to appear.</p>
          </div>
          <button type="button" onClick={dismissBanner} aria-label="Dismiss" className="rounded-md p-1 hover:bg-emerald-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {checkoutParam === 'cancelled' && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold">Checkout cancelled</p>
            <p className="mt-0.5 text-amber-800">No changes were made to your plan. You can upgrade anytime.</p>
          </div>
          <button type="button" onClick={dismissBanner} aria-label="Dismiss" className="rounded-md p-1 hover:bg-amber-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {billingUnavailable && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          {SUBSCRIPTIONS_UNAVAILABLE}
        </div>
      )}

      {/* Current plan */}
      <section className="bg-white rounded-2xl shadow-lg p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FF9324]/15">
              <Sparkles className="h-6 w-6 text-[#FF9324]" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-blue-900">Current plan</h2>
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  isFreePlan ? 'bg-slate-100 text-slate-700' : 'bg-[#FF9324] text-blue-950'
                }`}>
                  {planDetails.label}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {planDetails.price} · {isFreePlan ? 'Upgrade anytime to unlock more' : 'Thanks for subscribing!'}
              </p>
            </div>
          </div>

          {!isFreePlan && (
            <button
              type="button"
              onClick={handleManageSubscription}
              disabled={loading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {activeAction === 'portal' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard className="h-4 w-4" aria-hidden="true" />
              )}
              Manage subscription
            </button>
          )}
        </div>

        <ul className="mt-6 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-6 sm:grid-cols-2">
          {planDetails.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-sm text-slate-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FF9324]" aria-hidden="true" />
              {feature}
            </li>
          ))}
        </ul>
      </section>

      {/* Usage */}
      <section className="bg-white rounded-2xl shadow-lg p-6 sm:p-8">
        <h2 className="text-lg font-bold text-blue-900">Monthly usage</h2>
        <p className="mt-1 text-sm text-slate-500">Resets at the start of each billing cycle.</p>

        <div className="mt-6 space-y-6">
          <UsageMeter
            label="Invoices created"
            used={billing.invoicesUsed}
            limit={planDetails.invoicesLimit}
          />
          <UsageMeter
            label="AI requests"
            used={billing.aiUsed}
            limit={planDetails.aiLimit}
          />
        </div>
      </section>

      {/* Upgrade options */}
      {billing.plan !== 'business' && (
        <section className="bg-white rounded-2xl shadow-lg p-6 sm:p-8">
          <h2 className="text-lg font-bold text-blue-900">
            {isFreePlan ? 'Upgrade your plan' : 'Need more from AI?'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {isFreePlan
              ? 'Remove branding, email invoices directly to clients, and unlock AI insights.'
              : 'Get unlimited AI requests and priority support with Business.'}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {isFreePlan && (
              <button
                type="button"
                onClick={() => handleCheckout('pro')}
                disabled={loading}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-blue-950 shadow-sm transition-colors hover:bg-[#e8851c] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {activeAction === 'checkout-pro' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                Upgrade to Pro · $9/mo
              </button>
            )}
            <button
              type="button"
              onClick={() => handleCheckout('business')}
              disabled={loading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 text-sm font-semibold text-blue-900 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {activeAction === 'checkout-business' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              )}
              Upgrade to Business · $29/mo
            </button>
          </div>
        </section>
      )}
    </div>
  );
};

export default BillingPage;
