import { FEATURE_PAGES } from './featurePages.js';

export const SITE_URL = 'https://ai-invoice-generator-ddxr.vercel.app';
export const SITE_NAME = 'AI Invoice Generator';

// Metadata for indexable public routes. Emitted into server-rendered <head> at build time.
export const SEO_ROUTES = {
  '/': {
    title: 'AI Invoice Generator — Professional Invoices in Seconds',
    description: 'Create polished invoices from text with AI, track payments, send branded PDFs and payment reminders. Free to start for freelancers and small businesses.',
    canonical: `${SITE_URL}/`,
  },
  '/pricing': {
    title: 'Pricing — Free, Pro & Business | AI Invoice Generator',
    description: 'Start free with 5 invoices and 3 AI requests per month. Upgrade to Pro for unlimited invoices, automated overdue reminders, and branded PDFs.',
    canonical: `${SITE_URL}/pricing`,
  },
  '/about': {
    title: 'About — AI Invoice Generator',
    description: 'Learn how AI Invoice Generator helps freelancers and small businesses create invoices faster and get paid on time.',
    canonical: `${SITE_URL}/about`,
  },
  '/privacy': {
    title: 'Privacy Policy — AI Invoice Generator',
    description: 'How AI Invoice Generator collects, uses, and protects your account and invoice data.',
    canonical: `${SITE_URL}/privacy`,
  },
  '/terms': {
    title: 'Terms of Service — AI Invoice Generator',
    description: 'Terms governing use of AI Invoice Generator, including subscriptions, billing, and acceptable use.',
    canonical: `${SITE_URL}/terms`,
  },
  '/contact': {
    title: 'Contact — AI Invoice Generator',
    description: 'Get in touch with the AI Invoice Generator team for support, billing, or questions.',
    canonical: `${SITE_URL}/contact`,
  },
  ...Object.fromEntries(
    Object.entries(FEATURE_PAGES).map(([route, page]) => [
      route,
      { title: page.title, description: page.description, canonical: `${SITE_URL}${route}` },
    ])
  ),
};

// Excluded (utility) routes: rendered into static HTML for status 200 and
// marked noindex. Per the SEO skill, excluded pages need no canonical,
// description, Open Graph, or word-count checks.
export const EXCLUDED_ROUTES = {
  '/auth/login': { noindex: true },
  '/auth/signup': { noindex: true },
  '/auth/forgot-password': { noindex: true },
  '/auth/reset-password': { noindex: true },
  '/auth/google-callback': { noindex: true },
};

export const DEFAULT_SEO = SEO_ROUTES['/'];

export const buildHeadTags = (meta) => {
  const esc = (v) => String(v || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<link rel="canonical" href="${esc(meta.canonical)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(meta.canonical)}" />`,
    `<meta property="og:image" content="${SITE_URL}/logo.webp" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join('\n    ');
};

export const ORGANIZATION_JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/logo.webp`,
  contactPoint: {
    '@type': 'ContactPoint',
    email: 'kelvinramsiel@gmail.com',
    contactType: 'customer support',
  },
});
