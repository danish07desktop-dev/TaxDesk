-- Allow all 11 supported currencies in saved drafts while preserving existing rows.
-- Existing INR/USD/EUR/GBP drafts remain valid. No data is rewritten.

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.invoice_drafts'::regclass
      and con.contype = 'c'
      and con.conname <> 'invoice_drafts_currency_allowed'
      and pg_get_constraintdef(con.oid) ~* 'currency'
  loop
    execute format('alter table public.invoice_drafts drop constraint %I', constraint_name);
  end loop;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.invoice_drafts'::regclass
      and conname = 'invoice_drafts_currency_allowed'
      and contype = 'c'
  ) then
    alter table public.invoice_drafts
      add constraint invoice_drafts_currency_allowed
      check (currency in ('INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'CAD', 'AUD', 'JPY', 'CHF', 'SAR'));
  end if;
end;
$$;