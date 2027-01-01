import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { FEATURE_PAGES } from '../../utils/featurePages';
import Header from '../../components/landing/Header';
import Footer from '../../components/landing/Footer';

const FeaturePage = () => {
  const { pathname } = useLocation();
  const page = FEATURE_PAGES[pathname] || Object.values(FEATURE_PAGES)[0];
  const others = Object.entries(FEATURE_PAGES).filter(([route]) => route !== pathname);

  return (
    <div className="bg-white text-gray-600 min-h-screen">
      <Header />
      <main>
        <section className="bg-gradient-to-br from-blue-950 via-blue-900 to-blue-800 py-16 px-4 text-white">
          <div className="max-w-4xl mx-auto">
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-blue-100 hover:text-white mb-6">
              <ArrowLeft className="h-4 w-4" /> Back to home
            </Link>
            <span className="inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-orange-200">
              {page.navLabel}
            </span>
            <h1 className="mt-4 text-3xl md:text-5xl font-extrabold tracking-tight text-white">{page.heading}</h1>
            <p className="mt-4 text-lg text-blue-100/85 leading-relaxed max-w-3xl">{page.intro}</p>
          </div>
        </section>

        <section className="max-w-4xl mx-auto py-14 px-4">
          <div className="space-y-10">
            {page.sections.map((section) => (
              <div key={section.heading}>
                <h2 className="text-2xl font-bold text-blue-900 mb-3">{section.heading}</h2>
                <p className="text-base leading-relaxed text-slate-600">{section.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 rounded-2xl border border-orange-200 bg-orange-50/60 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-blue-900 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm text-blue-900 font-medium">{page.planNote}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link to="/pricing" className="text-sm font-semibold text-blue-900 hover:underline">View pricing</Link>
              <Link to="/auth/signup" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-blue-950 hover:bg-[#e8851c]">
                {page.cta} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        <section className="border-t border-slate-100 bg-slate-50 py-14 px-4">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-xl font-bold text-blue-900 mb-6">Explore other features</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {others.map(([route, item]) => (
                <Link
                  key={route}
                  to={route}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-blue-900 hover:border-blue-900"
                >
                  {item.navLabel} <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default FeaturePage;
