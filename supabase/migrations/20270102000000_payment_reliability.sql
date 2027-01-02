-- Phase 3B: Payment reliability and security preparation.
-- Additive only. Does not modify existing payment records except default backfill.
-- Reversible: drop constraint and column.

-- Preflight: ensure payments table exists
do $$
begin
  if not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'payments'
  ) then
    raise exception 'public.payments table does not exist';
  end if;
end $$;

-- Add idempotency key column (nullable first, then backfill, then not null)
alter table public.payments
  add column if not exists idempotency_key uuid default gen_random_uuid();

-- Backfill any nulls (should not exist due to default, but safe)
update public.payments
set idempotency_key = gen_random_uuid()
where idempotency_key is null;

-- Make not null
alter table public.payments
  alter column idempotency_key set not null;

-- Add unique constraint (idempotent)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'payments_user_idempotency_unique'
  ) then
    alter table public.payments
      add constraint payments_user_idempotency_unique
      unique (user_id, idempotency_key);
  end if;
end $$;
