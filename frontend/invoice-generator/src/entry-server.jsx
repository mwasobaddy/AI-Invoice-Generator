import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { AppRoutes } from './App';
import { AuthProvider } from './context/AuthContext';

// Used at build time to prerender indexable public routes into static HTML.
export function render(url) {
  const html = renderToStaticMarkup(
    <StaticRouter location={url}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </StaticRouter>
  );
  return { html };
}
