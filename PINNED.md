# Pinned Notes

## Billing / testing reminder (2027-01-01)

> Free limits are already active now, so if you're testing the app yourself and hit the 5-invoice or 3-AI cap, tell me and I'll put your account on Pro temporarily (or we can activate Stripe test mode).

- **Free plan:** 5 invoices/month, 3 AI requests/month, "Created with AI Invoice App" branding.
- **Pro ($9/mo):** unlimited invoices, 100 AI requests/month, no branding.
- **Business ($29/mo):** unlimited invoices + AI, no branding.
- **Stripe activation pending:** need `STRIPE_SECRET_KEY`, `STRIPE_PRO_PRICE_ID`, `STRIPE_BUSINESS_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` in Vercel; webhook endpoint `https://ai-invoice-generator-backend.vercel.app/api/billing/webhook`.
- **Manual override today:** update the user's `plan` field in MongoDB (`free` → `pro`) via the MongoDB MCP, or use the admin plan-override endpoint when built.

## Feature batch roadmap (implemented individually, no subagents)

- **Batch 6 — Automated overdue reminders** (DONE, commit `c502992`): daily cron (combined with existing `/api/keepalive` to stay within Hobby's 1 cron/day limit) sends branded reminder emails with share links for unpaid past-due invoices on Pro/Business; 3-day dedupe (max 50/run); manual "Send reminder" button for all plans; tracks `lastReminderSentAt` + `reminderCount`.
  - `CRON_SECRET` is set in Vercel (Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` to `/api/keepalive`; non-matching calls get 401). Keepalive never fails because of reminder errors.
  - Free reminders include "Created with AI Invoice App" branding; Pro/Business reminders are unbranded.
- **Batch 7 — Branded PDF download** (DONE, commit `d21f4c6`): real PDF (`jspdf` + `jspdf-autotable`, lazy-loaded chunk) with `public/logo.webp`, business details, line items, totals, notes, share link; "Created with AI Invoice App" footer only when `showBranding !== false` (Free). Available on InvoiceDetail, AllInvoices row action, and the public ShareInvoicePage. `getInvoices` and `getInvoiceById` now return `showBranding`.
- **Batch 8 — Client directory** (DONE, commit `81d7e95`): `Client` model with per-user unique email index, `/api/clients` CRUD + `/:id/invoices`, auto-save client when creating an invoice with a client email, `/clients` + `/clients/:id` pages, sidebar nav, and "Fill from saved client" autofill on CreateInvoice. Deleting a client does not alter existing invoices (they keep their embedded billingTo snapshot).
- **Batch 9 — Recurring invoices** (DONE, commits `440daf8` + fallback fix): `RecurringInvoice` templates (weekly/monthly/quarterly) with auto-email via shared `sendInvoiceEmail`; processed by the single daily `/api/keepalive` cron (Hobby 1 cron/day). Plan limits: Free 1 active schedule, Pro 5, Business unlimited. Deleting a schedule never deletes generated invoices.
  - Important: generated invoices fall back to owner profile / `'My Business'` / `'Business address not set'` when the business profile is incomplete, otherwise Mongoose `billingFrom` validation rejects generation.
- **Batch 10 — Stripe payment links**: public `POST /api/invoices/share/:id/:token/pay` creates a Stripe Checkout payment session; `checkout.session.completed` with `mode: 'payment'` marks the invoice paid (`status: 'paid'`, `paidAt`, `stripeCheckoutSessionId`) and emails a receipt to client + notification to owner. `GET /api/invoices/share/:id/:token` returns `paymentEnabled` so the "Pay <amount>" button appears only once `STRIPE_SECRET_KEY` is configured. Subscription webhook logic is untouched for `mode: 'subscription'`. No new webhook event needed — `checkout.session.completed` already covers both modes.

- **Batch 11 — Custom logo + Free watermark**: Pro/Business can upload a PNG/JPEG/WebP logo (≤1 MB, magic-byte validated) via `POST/DELETE /api/auth/logo`, stored as a data URL on `User.logo` and snapshotted as `Invoice.businessLogo` at creation. Client-side `invoicePdf.js` uses the uploaded logo on paid PDFs and renders a subtle diagonal + footer "Created with AI Invoice App" watermark on Free PDFs. No trial expiry exists — Free is permanent.

## Optional product/ops batches (2027-01-02 onward, one at a time)

- **Batch 12 — Admin plan override & overview** (DONE): `ADMIN_EMAILS` allowlist (set to `kelvinramsiel@gmail.com` in Vercel), `/api/admin/*` (overview, user search, set user plan, reset usage, audit log), `/admin` page (robots-disallowed + noindex). Cleanly solves "put my account on Pro for testing" without manual DB edits.
- **Batch 13 — Owner invoice viewed / paid notifications** (DONE): `POST /api/invoices/share/:id/:token/view` records `viewCount`/`lastViewedAt` and emails the owner (24h cooldown per invoice); manual status → `paid` also emails the owner once (`paidNotifiedAt`), complementing Stripe webhook paid notifications. InvoiceDetail shows view count & last viewed date.
- **Batch 14 — Multi-currency + VAT / tax ID**
- **Batch 15 — Invoice colour / templates**
- **Batch 16 — CSV / JSON export**
- **Batch 17 — Automated tests + CI** (lint, build, `seo_audit.py`)
- Stripe Customer Portal activation = owner action in Stripe Dashboard (pinned below).

## Working rules

- Implement one batch at a time directly (no subagent delegation).
- Add important decisions/caveats to this file as we go.
- Deploy backend + frontend to Vercel and verify end-to-end after each batch.
- Group related changes into logical commits (one commit per domain/batch, not many tiny commits).

## SEO (user's `seo-build-audit` skill, commit `e3fad16`)

- Local build audit and live site audit both score **100/100** (9 pages, 0 errors, 0 warnings, 3 intentional `page-excluded` infos).
- Fixed all 7 gates in order: explicit Vercel rewrites (unknown URLs now 404), prerendered static HTML for 6 indexable routes + 5 `noindex` auth routes, unique title/description/canonical/OG/JSON-LD in initial HTML, `robots.txt` + `sitemap.xml` in `public/`.
- Build runs `node scripts/prerender.mjs` (Vite client + SSR render via `src/entry-server.jsx` + `AppRoutes`); route metadata lives in `src/utils/seoMeta.js`.
- `noindex` on `/auth/*` is intentional; those are excluded utility pages, not SEO defects.
- Content accuracy pass (commit `2074f92`): removed false "14-day trial" / fabricated testimonials / "thousands of small businesses"; added 7 unique prerendered feature pages (`/features/*`), internal links, sitemap entries, and per-page metadata. Build + live audits now cover **16 pages at 100/100**.
- Still on our plate for ranking (not technical): Search Console verification + sitemap submission + URL Inspection on key pages; real testimonials/case studies; original guides/content; backlinks; custom domain; Stripe keys.

## Outside our code (owner / external actions)

These cannot be done from the repo alone — they require your accounts or external people:

1. **Google Search Console**: verify `ai-invoice-generator-ddxr.vercel.app`, submit `sitemap.xml`, and use URL Inspection → *Request Indexing* on `/`, `/pricing`, and key `/features/*` pages.
2. **Real social proof & authority**: collect genuine customer testimonials/case studies, publish original guides, and earn backlinks/mentions (Product Hunt, GitHub, directories). A 100/100 technical score proves eligibility, not rankings.
3. **Custom domain**: buy a branded domain, attach in Vercel (301 from `vercel.app`, no PageRank loss), and update `SITE_URL`, sitemap, `CLIENT_URL`, and `EMAIL_FROM`.
4. **Stripe live/test keys**: `STRIPE_SECRET_KEY`, `STRIPE_PRO_PRICE_ID`, `STRIPE_BUSINESS_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` (webhook URL `https://ai-invoice-generator-backend.vercel.app/api/billing/webhook`; events `checkout.session.completed`, `customer.subscription.created/updated/deleted`).

## AI insights (free & cached)

- `GET /api/ai/dashboard-summary` is **free** — it never consumes the monthly `aiCalls` quota (only AI text parsing and AI reminder drafts do).
- Result is cached on `User.dashboardInsight` keyed by a SHA-256 signature of the invoice summary; unchanged data returns the stored insight with `cached: true` and makes no Gemini call. Works even if `GEMINI_API_KEY` is temporarily missing, as long as a cache exists.
