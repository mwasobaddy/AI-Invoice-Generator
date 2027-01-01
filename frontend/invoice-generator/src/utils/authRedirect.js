const AUTH_ROUTES = [
  '/login', '/signup', '/forgot-password', '/reset-password',
  '/auth/login', '/auth/signup', '/auth/forgot-password', '/auth/reset-password', '/auth/google-callback'
];

// Resolve a location (or path string) passed via router state to a safe same-origin path.
export const getSafeRedirectPath = (from, fallback = '/dashboard') => {
  const raw = typeof from === 'string'
    ? from
    : from && typeof from === 'object'
      ? `${from.pathname || ''}${from.search || ''}${from.hash || ''}`
      : '';

  if (!raw || typeof raw !== 'string') return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || /[\\\r\n]/.test(raw)) return fallback;

  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return fallback;
    if (AUTH_ROUTES.includes(url.pathname)) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
};
