// Build the Vite client bundle, then prerender public routes into static HTML
// with complete <head> metadata so crawlers see real content on plain GET.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import {
  SEO_ROUTES,
  EXCLUDED_ROUTES,
  buildHeadTags,
  ORGANIZATION_JSON_LD,
} from '../src/utils/seoMeta.js';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const ssrDir = path.join(root, 'dist-ssr');

await build({ root, logLevel: 'warn' });
await build({
  root,
  build: {
    ssr: 'src/entry-server.jsx',
    outDir: 'dist-ssr',
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: 'entry-server.js' } },
  },
  logLevel: 'warn',
});

const { render } = await import(pathToFileURL(path.join(ssrDir, 'entry-server.js')).href);
const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

// Remove default metadata from index.html so each prerendered page emits exactly one of each.
const cleanTemplate = template
  .replace(/<title>[^<]*<\/title>/, '')
  .replace(/[ \t]*<meta name="description"[^>]*>\n?/g, '')
  .replace(/[ \t]*<link rel="canonical"[^>]*>\n?/g, '')
  .replace(/[ \t]*<meta property="og:[^"]+"[^>]*>\n?/g, '')
  .replace(/[ \t]*<meta name="twitter:[^"]+"[^>]*>\n?/g, '');

const allRoutes = { ...SEO_ROUTES, ...EXCLUDED_ROUTES };
for (const [route, meta] of Object.entries(allRoutes)) {
  const { html } = render(route);
  const head = meta.noindex
    ? '<title>Sign in — AI Invoice Generator</title>\n    <meta name="robots" content="noindex, nofollow" />'
    : `${buildHeadTags(meta)}\n    <script type="application/ld+json">${ORGANIZATION_JSON_LD}</script>`;
  const page = cleanTemplate
    .replace('</head>', `    ${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${html}</div>`);

  const outFile = route === '/'
    ? path.join(distDir, 'index.html')
    : path.join(distDir, route.slice(1), 'index.html');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, page);
  console.log(`prerendered ${route} -> ${path.relative(root, outFile)} (${html.length} chars body)`);
}

fs.rmSync(ssrDir, { recursive: true, force: true });
