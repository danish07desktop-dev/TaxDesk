# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

## Supabase authentication

Enable Email provider authentication in your Supabase project, then add its project URL and public anon key to `.env.local`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Restart the Vite dev server after changing environment variables. The anon key is intended for browser clients; never use a Supabase service-role key in a `VITE_` variable.

For password recovery, add the app callback paths to **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**. Include `http://localhost:5173/reset-password` for local development and `https://YOUR_DOMAIN/reset-password` for production, replacing `YOUR_DOMAIN` with the deployed host.

The account menu reads the signed-in user's `public.profiles` row (`id`, `email`, and `plan`). The `id` should match `auth.users.id`, and `plan` must be `free`, `pro`, or `business`. Configure row-level security so authenticated users can select only their own profile.

## Workspace data

Before using signed-in invoice, payment tracking, recurring schedules, reminders, and Rate Lab persistence, run the complete contents of [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor. It creates or updates the user-owned invoice, draft, and rate-calculation tables, including payment status, amount paid, due date, paid date, recurring schedule, and reminder tracking fields, plus updated-at triggers and row-level security policies. Existing invoice JSON is backfilled into the payment, recurring, and reminder fields. Each user's rows are restricted to their own `auth.uid()`.

The Invoice Studio's CA GST & TDS report exports saved invoices to a spreadsheet-ready CSV, with invoice-date and payment-status filters and per-currency summary totals. Recurring schedules can be filtered in Drafts and the Client Ledger; generating the next invoice creates a separate draft and advances its source schedule. Payment reminders can be copied or opened in WhatsApp/email, with activity tracked for guests and signed-in accounts.

Signed-out edits remain in memory only. After signing in, TaxDesk offers to import legacy browser data and guest edits as saved drafts without replacing the account's current invoice.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
