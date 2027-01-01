import { CheckCircle2, FileText } from 'lucide-react';

export const BrandMark = ({ compact = false }) => (
  <span className={`inline-flex items-center justify-center rounded-lg bg-blue-900 ${compact ? 'h-9 w-9' : 'h-10 w-10'}`}>
    <svg width={compact ? 20 : 22} height={compact ? 20 : 22} fill="none" viewBox="0 0 24 24" aria-hidden="true">
      <rect width="22" height="22" rx="4" fill="#fff" />
      <rect x="3" y="3" width="16" height="16" rx="4" fill="#1e3a8a" />
      <rect x="7" y="7" width="8" height="8" rx="2" fill="#fff" />
    </svg>
  </span>
);

const InvoicePreview = () => (
  <div className="relative w-full max-w-[420px]">
    {/* Soft depth accent behind the card */}
    <div className="absolute -inset-4 rounded-3xl bg-white/10 blur-2xl" aria-hidden="true" />

    <div className="relative rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-white/20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-blue-900">
            <FileText className="h-5 w-5" aria-hidden="true" />
            <span className="text-sm font-bold tracking-wide">INVOICE</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">#INV-2026-048 · Due in 14 days</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          PAID
        </span>
      </div>

      <div className="mt-3.5 rounded-xl bg-slate-50 px-4 py-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Billed to</p>
        <p className="mt-0.5 text-sm font-semibold text-blue-900">Acme Studio</p>
        <p className="text-xs text-slate-500">billing@acmestudio.co</p>
      </div>

      <div className="mt-4 space-y-2.5">
        <div className="flex items-center justify-between gap-4 text-sm">
          <div>
            <p className="font-medium text-slate-800">Brand identity design</p>
            <p className="text-xs text-slate-400">1 × $1,800.00</p>
          </div>
          <span className="font-semibold text-slate-800">$1,800.00</span>
        </div>
        <div className="h-px bg-slate-100" />
        <div className="flex items-center justify-between gap-4 text-sm">
          <div>
            <p className="font-medium text-slate-800">Landing page build</p>
            <p className="text-xs text-slate-400">1 × $1,200.00</p>
          </div>
          <span className="font-semibold text-slate-800">$1,200.00</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3.5">
        <span className="text-sm font-semibold text-slate-500">Total paid</span>
        <span className="text-xl font-bold text-blue-900">$3,000.00</span>
      </div>

    </div>

  </div>
);

const AuthLayout = ({ title, subtitle, children, footer }) => {
  return (
    <div className="min-h-screen flex bg-[#fcfbfc] font-display">
      {/* Left brand showcase */}
      <aside className="relative hidden lg:flex lg:w-[52%] flex-col justify-between overflow-hidden bg-gradient-to-br from-blue-950 via-blue-900 to-blue-800 px-12 py-6 xl:px-16 xl:py-8">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.22) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-primary/20 blur-3xl" aria-hidden="true" />

        <div className="relative flex items-center gap-3">
          <BrandMark />
          <span className="text-lg font-bold tracking-tight text-white">AI Invoice App</span>
        </div>

        <div className="relative my-4 max-w-lg">
          <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-orange-200">
            Simple, smart invoicing
          </span>
          <h1 className="mt-4 text-[36px] font-bold leading-tight tracking-tight text-white xl:text-[40px]">
            Invoicing that works as hard as you do
          </h1>
          <p className="mt-3 text-base leading-relaxed text-blue-100/80">
            Send polished invoices and get paid on time.
          </p>
          <div className="mt-4 flex justify-start">
            <InvoicePreview />
          </div>
        </div>

        <p className="relative text-sm text-blue-100/70">
          Trusted by independent teams to send invoices in seconds and get paid on time.
        </p>
      </aside>

      {/* Right form canvas */}
      <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8 lg:w-[48%]">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <BrandMark compact />
            <span className="text-base font-bold tracking-tight text-blue-900">AI Invoice App</span>
          </div>

          {/* Borderless on large screens (the split panel already frames the form);
              a subtle card anchors the form on small screens where the split disappears. */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-sm sm:p-8 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            <div className="mb-7">
              <h2 className="text-2xl font-bold tracking-tight text-blue-900 sm:text-[28px]">{title}</h2>
              {subtitle && <p className="mt-2 text-sm leading-relaxed text-slate-500">{subtitle}</p>}
            </div>

            {children}
          </div>

          {footer && <div className="mt-6 text-center text-sm text-slate-500">{footer}</div>}
        </div>
      </main>
    </div>
  );
};

export default AuthLayout;
