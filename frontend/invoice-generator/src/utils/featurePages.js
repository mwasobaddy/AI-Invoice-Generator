// Genuine, distinct content for each feature landing page.
export const FEATURE_PAGES = {
  '/features/ai-invoice-parsing': {
    navLabel: 'AI Invoice Creation',
    title: 'AI Invoice Generator from Text — AI Invoice Generator',
    description: 'Paste an email, work description, or receipt and let AI extract client details, line items, quantities, taxes, and totals into an editable invoice draft.',
    heading: 'Turn plain text into a structured invoice',
    intro: 'Instead of filling out the same fields for every client, describe the job in a sentence or paste the email thread where you agreed on the work. AI Invoice Generator reads the text and pre-fills a complete invoice you can review before saving.',
    sections: [
      {
        heading: 'What the AI extracts',
        body: 'Client name, email, address, and phone; line-item descriptions, quantities, unit prices, and tax percentages; notes and payment terms such as Net 15 or Net 30. Totals, subtotal, and tax are calculated by the app — not guessed by the model.',
      },
      {
        heading: 'Review before you save',
        body: 'Every field stays editable. The AI produces a draft, never an auto-sent invoice, so you verify the numbers and business details before anything is stored or shared.',
      },
      {
        heading: 'Who it helps',
        body: 'Freelancers billing from email threads, agencies turning project scopes into invoices, and small teams that want to avoid repetitive data entry.',
      },
    ],
    planNote: 'Included on all plans. Free includes 3 AI requests per month; Pro includes 100; Business is unlimited.',
    cta: 'Try AI invoice creation',
  },
  '/features/pdf-and-sharing': {
    navLabel: 'Branded PDFs & Share Links',
    title: 'Branded Invoice PDFs & Share Links | AI Invoice App',
    description: 'Download a branded invoice PDF with your logo and business details, or send clients a signed shareable link they can open without an account.',
    heading: 'Deliver a polished invoice in one click',
    intro: 'Your invoice is only useful once the client can read it. Download a clean, print-ready PDF or share a private link — clients never need to register or remember another password.',
    sections: [
      {
        heading: 'Branded PDF download',
        body: 'The generated PDF includes your logo, business address and contact details, client billing information, a line-item table, subtotal, tax, total, notes, and payment terms. Pro and Business plans remove the footer branding.',
      },
      {
        heading: 'Signed shareable links',
        body: 'Each invoice has an HMAC-signed URL containing a unique token. Only someone with that link can view the invoice, and the token stays valid even if you later edit the invoice.',
      },
      {
        heading: 'Client view & notifications',
        body: 'The public invoice page shows status, paid date, a Print button, a Download PDF button, and — when enabled — a Pay Online button. When a client opens the link, you receive an owner notification (at most once per invoice every 24 hours) and can see the view count in Invoice Detail.',
      },
    ],
    planNote: 'PDF download and shareable links are available on every plan. Free PDFs carry an AI Invoice App watermark; Pro and Business can upload their own logo and remove it.',
    cta: 'Create your first invoice',
  },
  '/features/online-payments': {
    navLabel: 'Email & Online Payments',
    title: 'Email Invoices & Online Payments | AI Invoice App',
    description: 'Email invoices from your own address, share a secure link, and let clients pay by card through Stripe Checkout with automatic payment receipts.',
    heading: 'From invoice to paid, without the back-and-forth',
    intro: 'Send an invoice directly to your client’s email with a personal message and a link to view it online. When online payments are enabled, clients can pay by card on that same page.',
    sections: [
      {
        heading: 'Email delivery',
        body: 'Invoices are sent over SMTP from your configured sender address with the invoice number, total, due date, and a direct View Invoice button. A branded display name keeps your business front and centre.',
      },
      {
        heading: 'Stripe Checkout payments',
        body: 'Clients click Pay to open a secure Stripe-hosted payment page. On successful payment, a verified Stripe webhook marks the invoice as paid, records the paid date, and emails a receipt to the client and a paid notification to you.',
      },
      {
        heading: 'Clear status everywhere',
        body: 'Paid status is reflected in your invoice list, the client’s shared page, and dashboard totals — no manual reconciliation needed.',
      },
    ],
    planNote: 'Email invoices and online payments are available on all plans. Stripe keys are required to activate card payments.',
    cta: 'Get started free',
  },
  '/features/automated-reminders': {
    navLabel: 'Automated Overdue Reminders',
    title: 'Automated Overdue Invoice Reminders | AI Invoice Generator',
    description: 'Automatically email polite payment reminders with a shareable invoice link for unpaid past-due invoices, with built-in deduplication to avoid spam.',
    heading: 'Chase late payments without awkward emails',
    intro: 'Overdue invoices are easier to collect when a polite, consistent reminder goes out automatically. Pro and Business plans run a daily check for unpaid invoices past their due date and email the client directly.',
    sections: [
      {
        heading: 'What a reminder contains',
        body: 'A friendly greeting, the invoice number, amount due, due date, how many days overdue it is, and a button that opens the client’s private invoice page where they can view, download, or pay.',
      },
      {
        heading: 'Built-in cooldown',
        body: 'Automated reminders are sent at most once every 3 days per invoice (limited to 50 per daily run), so you never bombard a client. You can also send a one-off reminder manually from any unpaid invoice.',
      },
      {
        heading: 'Manual AI reminder drafts',
        body: 'On any plan, generate a tailored, courteous reminder message with AI and copy it into your own email if you prefer to send it yourself.',
      },
    ],
    planNote: 'Automated daily reminders are a Pro and Business feature. Manual reminder emails are available on all plans.',
    cta: 'See pricing plans',
  },
  '/features/recurring-invoices': {
    navLabel: 'Recurring Invoices',
    title: 'Recurring Invoices — Weekly & Monthly | AI Invoice App',
    description: 'Schedule invoices to be generated and emailed automatically every week, month, or quarter — ideal for retainers and subscriptions.',
    heading: 'Put repeat billing on autopilot',
    intro: 'If you bill the same client on a regular schedule, set up a template once. A single daily job creates the invoice when it is due and emails the client automatically.',
    sections: [
      {
        heading: 'Flexible schedules',
        body: 'Choose weekly, monthly, or quarterly billing, set the first run date, define line items and payment terms, and choose whether to auto-email each generated invoice.',
      },
      {
        heading: 'Pause, edit, or delete',
        body: 'Schedules can be paused and resumed at any time. Deleting a schedule stops future invoices but never removes invoices that were already generated.',
      },
      {
        heading: 'Plan limits',
        body: 'Free includes 1 active recurring schedule, Pro includes 5, and Business includes unlimited schedules.',
      },
    ],
    planNote: 'Free: 1 active schedule · Pro: 5 · Business: unlimited.',
    cta: 'Set up recurring billing',
  },
  '/features/client-directory': {
    navLabel: 'Client Directory',
    title: 'Client Directory & Invoice History | AI Invoice App',
    description: 'Save client contact details, autofill new invoices in one click, and track total billed and outstanding balances for every client.',
    heading: 'Keep every client and their balance in one place',
    intro: 'Your client directory builds itself as you invoice. Saved clients can be picked from a dropdown on new invoices and recurring schedules so you stop retyping addresses and emails.',
    sections: [
      {
        heading: 'Automatic saving',
        body: 'When you create an invoice with a valid client email, the client is added or updated in your directory automatically — no duplicate entries.',
      },
      {
        heading: 'Per-client history and balances',
        body: 'Open any client to see their contact details, every invoice you have sent them, total billed, and the amount still outstanding.',
      },
      {
        heading: 'Your data stays yours',
        body: 'Client records are scoped to your account. Deleting a client from the directory leaves existing invoices untouched because invoices keep their own billing snapshot.',
      },
    ],
    planNote: 'The client directory is included on all plans, including Free.',
    cta: 'Start organising clients',
  },
  '/features/dashboard-insights': {
    navLabel: 'AI Dashboard Insights',
    title: 'AI Dashboard Insights for Invoices | AI Invoice App',
    description: 'Get short, actionable insights about paid and unpaid invoices, revenue, and outstanding amounts generated automatically from your invoice data.',
    heading: 'Understand your cash flow at a glance',
    intro: 'Your dashboard summarises total invoices, paid revenue, outstanding amounts, and recent invoices, then asks AI for five concise, practical insights about your business finances.',
    sections: [
      {
        heading: 'What gets analysed',
        body: 'Invoice count, paid vs. unpaid split, revenue collected, total outstanding, and your five most recent invoices. Insights highlight trends and collection opportunities rather than repeating raw numbers.',
      },
      {
        heading: 'Private by design',
        body: 'Only the aggregate summary is sent for insight generation — never your password or account credentials. You can regenerate insights whenever your invoice data changes.',
      },
      {
        heading: 'Built for non-accountants',
        body: 'Plain-language takeaways help freelancers spot unpaid work and plan cash flow without spreadsheets.',
      },
    ],
    planNote: 'Dashboard insights are free on every plan — they never use your monthly AI request allowance, and are cached while your invoice data stays the same.',
    cta: 'View the dashboard',
  },
};
