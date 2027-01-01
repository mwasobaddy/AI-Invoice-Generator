import { Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';

const LegalPage = ({ title, subtitle, children }) => (
  <div className="min-h-screen bg-[#fcfbfc] font-display">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
        <Link to="/" className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-blue-900">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-900 text-white">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          AI Invoice App
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-900 hover:text-blue-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
      </div>
    </header>

    <main className="mx-auto max-w-3xl px-6 py-12 sm:py-16">
      <h1 className="text-3xl font-bold tracking-tight text-blue-900 sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-3 text-base leading-relaxed text-slate-600">{subtitle}</p>}

      <div className="mt-10 space-y-6 rounded-2xl border border-slate-200/80 bg-white p-7 text-[15px] leading-relaxed text-slate-700 shadow-sm sm:p-10">
        {children}
      </div>

      <div className="mt-8 text-center">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-900 hover:text-blue-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
      </div>
    </main>
  </div>
);

export default LegalPage;
