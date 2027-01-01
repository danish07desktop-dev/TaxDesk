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

Without the trigger/backfill, signup can succeed but `fetchUserProfile()` will throw “No public.profiles row was found for this account,” and the workspace cannot load. Confirm the provisioning trigger/backfill exists in production before launch.

## Plan entitlements

`isSubscriptionActive(profile, now)` returns true only when all of the following are true:

- The profile exists.
- `plan` is `pro` or `business`.
- `plan_status` is `active`.
- `valid_until` is NULL or later than `now`; an invalid date makes the subscription inactive.

`usePlan` exposes `isProActive`. The `isPro` value is the same as `isProActive`. A development-only local override can force Pro when no account profile exists and `VITE_DEV_PLAN=pro` is set, but that override is disabled outside development.

Entitlements are not changed client-side. Manual UPI verification remains the activation path for paid plans.

## Routes

Valid routes include:

- `/`, `/invoices`, `/cashflow`, `/rate-calculator`, `/guides`, `/pricing`, `/leads`
- `/privacy`, `/terms`, `/reset-password`

`/privacy-policy` and `/terms-of-service` are aliases for the privacy and terms pages. `/refund` and `/refund-policy` redirect to `/terms`, including trailing-slash versions. Trailing slashes on valid routes are normalized.

## Workspace and data behavior

- Signed-in data is stored in Supabase and scoped by RLS to the signed-in user.
- Guest edits stay in memory for the current page session. Older browser-saved workspace copies may be offered for import after sign-in; they are not restored automatically.
- Payment collection uses manual UPI verification. There is no embedded payment gateway or automatic subscription billing in the application.

## Deployment

- Build command: `npm run build`; output directory: `dist`.
- Vercel auto-detects the Vite app. `vercel.json` rewrites routes to `/index.html` for client-side deep links.
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the deployment environment. Redeploy after changing them.
- Ensure Supabase redirect URLs include the production `/reset-password` route and app origin.
- Confirm the profile provisioning trigger/backfill and all RLS policies exist in the production Supabase project.
- After deployment, verify `/privacy`, `/terms`, `/refund-policy`, `/refund`, and trailing-slash versions of valid routes.

## Verification

- `npm run lint`
- `npm run build`
- TypeScript typecheck through the build (`tsc -b`) or `tsc -b --noEmit`