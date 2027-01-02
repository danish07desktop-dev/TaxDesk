# ZyroBill

ZyroBill is a GST/TDS invoicing, recurring-invoice, and cashflow workspace for Indian freelancers and small service businesses. It is a client-side React application with Supabase Auth and Postgres for sign-in and signed-in workspace data.

## Stack and architecture

- React 19, TypeScript, Vite 8, and Tailwind CSS v4.
- There is no React Router. `src/App.tsx` owns the current route and renders the selected page; valid routes are normalized in `readInitialRoute`.
- Route components are lazy-loaded, and `vite.config.ts` creates manual chunks for React/ReactDOM and Supabase.
- Supabase Auth, Postgres, and row-level security (RLS) provide authentication and signed-in persistence.
- Main areas: Invoice Studio (invoices, drafts, recurring invoices, CA GST/TDS report, CSV exports), Cashflow (dashboard, ledger, expenses, payment history), Leads, Rate Lab/44ADA, Guides, Pricing, and legal/contact pages.
- `src/lib/database.ts` contains Supabase CRUD operations. `src/hooks/usePlan.ts` contains entitlement logic. `src/lib/supabase.ts` contains client/config handling.

## Scripts

Run with Node 22+ (Node 26 was used for verification):

```bash
npm install
npm run dev
npm run build
npm run lint
npm run preview
```

`npm run build` runs `tsc -b && vite build`.

## Environment variables

The browser app requires:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Use only the Supabase anon/public key in a `VITE_` variable. Never place a service-role key in a `VITE_` variable or in the client bundle. For local development, put these in `.env.local`; for Vercel/production, set them in the deployment environment and redeploy/restart after changing them.

Enable Email authentication in Supabase and configure the Site URL and redirect URLs. Include the app origin and `/reset-password` for password recovery. Confirm that confirmation emails and email delivery are configured correctly.

## Supabase schema and profile provisioning

Apply the database schema, RLS policies, and provisioning logic through your chosen deployment process. `supabase/schema.sql` contains the tables, RLS policies, and `handle_new_user` trigger/backfill.

`handle_new_user` is `SECURITY DEFINER` with an explicit empty `search_path`. It inserts a profile with `plan = 'free'`, `plan_status = 'incomplete'`, and NULL `valid_until` using `ON CONFLICT DO NOTHING`; it never updates an existing profile and never grants Pro or Business. The backfill covers existing auth users who do not yet have a profile.

A matching migration is present in the working tree at:

`supabase/migrations/20270101180000_profile_provisioning.sql`

If your deployment uses migration files, ensure this migration is included and applied by your process. If you use `schema.sql`, ensure the trigger/backfill is included. This repository does not apply migrations automatically.

Without the trigger/backfill, signup can succeed but the app cannot load an existing profile. The app now attempts a safe recovery insert of a free/incomplete profile only when the row is genuinely missing, using the signed-in user's own ID and RLS-protected insert policy. If the row exists but cannot be read, or provisioning is blocked by RLS/permissions, the app shows a retry/provisioning error and keeps you signed in. It never grants Pro, Business, or an active entitlement, and it never modifies protected profile fields. Confirm the provisioning trigger/backfill and the recovery path in production before launch.

## Plan entitlements

`isSubscriptionActive(profile, now)` returns true only when all of the following are true:

- The profile exists.
- `plan` is `pro` or `business`.
- `plan_status` is `active`.
- `valid_until` is NULL or later than `now`; an invalid date makes the subscription inactive.

`usePlan` exposes `isProActive`. The `isPro` value is the same as `isProActive`. A development-only local override can force Pro when no account profile exists and `VITE_DEV_PLAN=pro` is set, but that override is disabled outside development.

Profile entitlement writes are protected by RLS and revoked column privileges. The client cannot grant Pro/Business or modify `plan`, `plan_status`, or `valid_until`; those fields remain server-controlled. Pro gating itself is client-side and is refreshed on window focus, tab visibility, and every 5 minutes. A transient profile revalidation failure keeps the last known profile and shows a warning; a genuinely missing/invalid/provisioning profile fails closed to free. Manual UPI verification remains the activation path for paid plans.

## Routes

Valid routes include:

- `/`, `/invoices`, `/cashflow`, `/rate-calculator`, `/guides`, `/pricing`, `/leads`, `/contact`
- `/privacy`, `/terms`, `/reset-password`

`/privacy-policy` and `/terms-of-service` are aliases for the privacy and terms pages. `/refund` and `/refund-policy` redirect to `/terms`, including trailing-slash versions. Trailing slashes on valid routes are normalized.

## Workspace and data behavior

- Signed-in data is stored in Supabase and scoped by RLS to the signed-in user.
- Guest edits stay in memory for the current page session. Older browser-saved workspace copies may be offered for import after sign-in; they are not restored automatically.
- Payment collection uses manual UPI verification. There is no embedded payment gateway or automatic subscription billing in the application.

## Payment accounting rules

Data-source precedence:

- Invoice/draft `amountPaid` is the cumulative total received for that invoice/draft, including advances and recorded payments when the existing sync/manual flow has applied them. It is not a subsequent-payments-only balance.
- `advanceReceived` is the advance/legacy component. It may overlap with `amountPaid` and is never added to it. When `amountPaid` is zero, the advance is the only received evidence.
- Cashflow payment-ledger rows are independent evidence of payments. When reconciling an invoice, use the greatest of invoice total received, ledger sum, and legacy advance; do not sum them. A ledger row already represented in invoice fields must not be counted twice.
- Each payment submission attempt uses a stable client-generated idempotency key. Retries of the same attempt reuse that key, while changing or cancelling the payment starts a new attempt. The database unique constraint `(user_id, idempotency_key)` prevents duplicate inserts on retry.
- Primary invoice storage and draft storage use the same invoice/draft payment fields. Loading or clearing does not rewrite payment records.

Formula:

- Net Payable = Invoice Total - Applicable TDS.
- Total Received = `max(0, amountPaid, advanceReceived)` for an invoice or draft.
- Total Received with ledger evidence = `max(0, amountPaid, advanceReceived, ledger sum)`.
- Remaining Balance = `max(0, Net Payable - Total Received)`.
- Status: paid when Total Received >= Net Payable and Net Payable is valid; partial when 0 < Total Received < Net Payable; overdue when past due and Remaining Balance > 0; otherwise sent/draft. A stale `paid` flag with insufficient received evidence is not trusted.
- Cashflow received = `max(invoice total received, ledger sum for that invoice, legacy advance)`; remaining = `max(0, billed - received)`.
- Manual amount edits clamp the stored `amountPaid` to the invoice net and floor it at the advance (capped at net), so an edit cannot lower total received below a genuine advance. These edits do not create ledger rows.

Shared helpers in `src/utils/paymentBalance.ts` and `src/utils/taxCalculations.ts` are used by InvoicePreview, Invoice Studio, Cashflow, reminders, invoice summaries, and CA reports. Historical payment records and legacy backfill behavior are preserved.

Known ambiguity: if a legacy record stored `amountPaid` as subsequent payments only and also stored a separate genuine `advanceReceived`, the data model has no flag to distinguish that from a cumulative total. In that case `max()` cannot add the advance and would undercount. That specific historical interpretation requires owner review or a data-flag migration; it is not guessed here.

## Migration rollback notes

Manual rollback is a last resort. Prefer restoring a verified database backup.

Payment reliability migration (`20270102000000_payment_reliability.sql`):

```sql
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_user_idempotency_unique;
ALTER TABLE public.payments DROP COLUMN IF EXISTS idempotency_key;
```

Draft currency migration (`20270102000100_draft_currency.sql`):

```sql
ALTER TABLE public.invoice_drafts DROP CONSTRAINT IF EXISTS invoice_drafts_currency_allowed;
ALTER TABLE public.invoice_drafts ADD CONSTRAINT invoice_drafts_currency_check
  CHECK (currency IN ('INR', 'USD', 'EUR', 'GBP'));
```

Rolling back the draft currency migration removes support for AED, SGD, CAD, AUD, JPY, CHF, and SAR. Do not edit historical financial records during rollback.

## Deployment

- Build command: `npm run build`; output directory: `dist`.
- Vercel auto-detects the Vite app. `vercel.json` rewrites routes to `/index.html` for client-side deep links.
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the deployment environment. Redeploy after changing them.
- Ensure Supabase redirect URLs include the production `/reset-password` route and app origin.
- Confirm the profile provisioning trigger/backfill and all RLS policies exist in the production Supabase project.
- After deployment, verify `/privacy`, `/terms`, `/contact`, `/refund-policy`, `/refund`, and trailing-slash versions of valid routes.

## Verification

- `npm run lint`
- `npm run build`
- `npm run test` (16 Node built-in test cases covering advance-only, advance + subsequent, multiple ledger payments, cumulative `amountPaid`, ledger duplicates, legacy advance, paid/partial, TDS, overdue, zero-value, draft, manual edits, negative values, and all supported currencies)
- TypeScript typecheck through the build (`tsc -b`) or `tsc -b --noEmit`
- Manual UI/runtime checks (not performed here): advance-only invoice (balance = net - advance, partial); full payment by `amountPaid` (zero balance, paid); `amountPaid` plus `advanceReceived` not double-counted (received = greater of the two, not the sum); TDS-applied net with advance/partial payment; legacy invoice with advance only; multiple Cashflow ledger rows where ledger sum, invoice amount, and legacy advance disagree (received = greatest, not summed); draft load/clear leaves payment fields unchanged and manual paid/partial edits use total received; failed payment or invoice sync does not silently alter historical amounts.