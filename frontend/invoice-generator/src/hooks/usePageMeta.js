import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SEO_ROUTES } from '../utils/seoMeta';

const EXCLUDED_PREFIXES = [
  '/auth/', '/dashboard', '/invoices', '/clients',
  '/recurring', '/profile', '/billing', '/share/', '/admin',
];

// Client-side title/robots sync for SPA navigation. Indexable pages already
// ship their complete <head> from build-time prerendering.
export const PageMeta = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = SEO_ROUTES[pathname];
    let robots = document.querySelector('meta[name="robots"]');

    if (meta) {
      document.title = meta.title;
      if (robots) robots.remove();
    } else if (EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
      if (!robots) {
        robots = document.createElement('meta');
        robots.name = 'robots';
        document.head.appendChild(robots);
      }
      robots.setAttribute('content', 'noindex, nofollow');
    }
  }, [pathname]);

  return null;
};
