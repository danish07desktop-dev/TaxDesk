create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  status text not null default 'draft',
  amount_paid numeric not null default 0,
  advance_received numeric not null default 0,
  due_date date,
  paid_at date,
  recurring_enabled boolean not null default false,
  recurring_frequency text not null default 'monthly',
  recurring_next_run_date date,
  recurring_auto_increment_number boolean not null default true,
  last_reminded_at timestamptz,
  reminder_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_status_check check (status in ('draft', 'sent', 'paid', 'overdue', 'partial')),
  constraint invoices_amount_paid_check check (amount_paid >= 0),
  constraint invoices_advance_received_check check (advance_received >= 0),
  constraint invoices_recurring_frequency_check check (recurring_frequency in ('monthly', 'quarterly')),
  constraint invoices_reminder_count_check check (reminder_count >= 0)
);

create table if not exists public.invoice_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  invoice_number text not null,
  client_label text not null default '',
  status text not null default 'draft',
  amount_paid numeric not null default 0,
  advance_received numeric not null default 0,
  due_date date,
  paid_at date,
  recurring_enabled boolean not null default false,
  recurring_frequency text not null default 'monthly',
  recurring_next_run_date date,
  recurring_auto_increment_number boolean not null default true,
  last_reminded_at timestamptz,
  reminder_count integer not null default 0,
  net_payable numeric not null default 0,
  currency text not null default 'INR'
    check (currency in ('INR', 'USD', 'EUR', 'GBP')),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  legacy_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, legacy_id),
  constraint invoice_drafts_status_check check (status in ('draft', 'sent', 'paid', 'overdue', 'partial')),
  constraint invoice_drafts_amount_paid_check check (amount_paid >= 0),
  constraint invoice_drafts_advance_received_check check (advance_received >= 0),
  constraint invoice_drafts_recurring_frequency_check check (recurring_frequency in ('monthly', 'quarterly')),
  constraint invoice_drafts_reminder_count_check check (reminder_count >= 0)
);

alter table public.invoices
  add column if not exists status text not null default 'draft',
  add column if not exists amount_paid numeric not null default 0,
  add column if not exists advance_received numeric not null default 0,
  add column if not exists due_date date,
  add column if not exists paid_at date,
  add column if not exists recurring_enabled boolean not null default false,
  add column if not exists recurring_frequency text not null default 'monthly',
  add column if not exists recurring_next_run_date date,
  add column if not exists recurring_auto_increment_number boolean not null default true,
  add column if not exists last_reminded_at timestamptz,
  add column if not exists reminder_count integer not null default 0;

alter table public.invoices
  drop constraint if exists invoices_status_check,
  drop constraint if exists invoices_amount_paid_check,
  drop constraint if exists invoices_advance_received_check,
  drop constraint if exists invoices_recurring_frequency_check,
  drop constraint if exists invoices_reminder_count_check,
  add constraint invoices_status_check check (status in ('draft', 'sent', 'paid', 'overdue', 'partial')),
  add constraint invoices_amount_paid_check check (amount_paid >= 0),
  add constraint invoices_advance_received_check check (advance_received >= 0),
  add constraint invoices_recurring_frequency_check check (recurring_frequency in ('monthly', 'quarterly')),
  add constraint invoices_reminder_count_check check (reminder_count >= 0);

alter table public.invoice_drafts
  add column if not exists amount_paid numeric not null default 0,
  add column if not exists advance_received numeric not null default 0,
  add column if not exists due_date date,
  add column if not exists paid_at date,
  add column if not exists recurring_enabled boolean not null default false,
  add column if not exists recurring_frequency text not null default 'monthly',
  add column if not exists recurring_next_run_date date,
  add column if not exists recurring_auto_increment_number boolean not null default true,
  add column if not exists last_reminded_at timestamptz,
  add column if not exists reminder_count integer not null default 0;

alter table public.invoice_drafts
  drop constraint if exists invoice_drafts_status_check,
  drop constraint if exists invoice_drafts_amount_paid_check,
  drop constraint if exists invoice_drafts_advance_received_check,
  drop constraint if exists invoice_drafts_recurring_frequency_check,
  drop constraint if exists invoice_drafts_reminder_count_check,
  add constraint invoice_drafts_status_check check (status in ('draft', 'sent', 'paid', 'overdue', 'partial')),
  add constraint invoice_drafts_amount_paid_check check (amount_paid >= 0),
  add constraint invoice_drafts_advance_received_check check (advance_received >= 0),
  add constraint invoice_drafts_recurring_frequency_check check (recurring_frequency in ('monthly', 'quarterly')),
  add constraint invoice_drafts_reminder_count_check check (reminder_count >= 0);

update public.invoices
set status = case
      when data->>'status' in ('draft', 'sent', 'paid', 'overdue', 'partial') then data->>'status'
      else status
    end,
    amount_paid = case
      when coalesce(data->>'amountPaid', '') ~ '^[0-9]+([.][0-9]+)?$'
        then (data->>'amountPaid')::numeric
      else amount_paid
    end,
    advance_received = case
      when coalesce(data->>'advanceReceived', '') ~ '^[0-9]+([.][0-9]+)?$'
        then (data->>'advanceReceived')::numeric
      else advance_received
    end,
    due_date = coalesce(
      case when coalesce(data->>'dueDate', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then (data->>'dueDate')::date end,
      case when coalesce(data->'meta'->>'dueDate', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then (data->'meta'->>'dueDate')::date end,
      due_date
    ),
    paid_at = case
      when coalesce(data->>'paidAt', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then (data->>'paidAt')::date
      else paid_at
    end,
    recurring_enabled = coalesce(data->'recurring'->>'enabled', 'false') = 'true',
    recurring_frequency = case
      when data->'recurring'->>'frequency' in ('monthly', 'quarterly') then data->'recurring'->>'frequency'
      else 'monthly'
    end,
    recurring_next_run_date = case
      when coalesce(data->'recurring'->>'nextRunDate', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        then (data->'recurring'->>'nextRunDate')::date
      else null
    end,
    recurring_auto_increment_number = coalesce(data->'recurring'->>'autoIncrementNumber', 'true') <> 'false',
    last_reminded_at = case
      when coalesce(data->>'lastRemindedAt', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T.*Z$'
        then (data->>'lastRemindedAt')::timestamptz
      when coalesce(data->>'lastRemindedAt', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        then (data->>'lastRemindedAt')::date::timestamptz
      else last_reminded_at
    end,
    reminder_count = case
      when coalesce(data->>'reminderCount', '') ~ '^[0-9]+$' then (data->>'reminderCount')::integer
      else reminder_count
    end;

update public.invoices
set data = data || jsonb_build_object(
  'status', status,
  'amountPaid', amount_paid,
  'advanceReceived', advance_received,
  'dueDate', coalesce(due_date::text, ''),
  'paidAt', paid_at::text,
  'recurring', jsonb_build_object(
    'enabled', recurring_enabled,
    'frequency', recurring_frequency,
    'nextRunDate', coalesce(recurring_next_run_date::text, ''),
    'autoIncrementNumber', recurring_auto_increment_number
  ),
  'lastRemindedAt', coalesce(last_reminded_at::text, ''),
  'reminderCount', reminder_count
);

update public.invoice_drafts
set status = case
      when data->>'status' in ('draft', 'sent', 'paid', 'overdue', 'partial') then data->>'status'
      else status
    end,
    amount_paid = case
      when coalesce(data->>'amountPaid', '') ~ '^[0-9]+([.][0-9]+)?$'
        then (data->>'amountPaid')::numeric
      else amount_paid
    end,
    advance_received = case
      when coalesce(data->>'advanceReceived', '') ~ '^[0-9]+([.][0-9]+)?$'
        then (data->>'advanceReceived')::numeric
      else advance_received
    end,
    due_date = coalesce(
      case when coalesce(data->>'dueDate', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then (data->>'dueDate')::date end,
      case when coalesce(data->'meta'->>'dueDate', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then (data->'meta'->>'dueDate')::date end,
      due_date
    ),
    paid_at = case
      when coalesce(data->>'paidAt', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then (data->>'paidAt')::date
      else paid_at
    end,
    recurring_enabled = coalesce(data->'recurring'->>'enabled', 'false') = 'true',
    recurring_frequency = case
      when data->'recurring'->>'frequency' in ('monthly', 'quarterly') then data->'recurring'->>'frequency'
      else 'monthly'
    end,
    recurring_next_run_date = case
      when coalesce(data->'recurring'->>'nextRunDate', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        then (data->'recurring'->>'nextRunDate')::date
      else null
    end,
    recurring_auto_increment_number = coalesce(data->'recurring'->>'autoIncrementNumber', 'true') <> 'false',
    last_reminded_at = case
      when coalesce(data->>'lastRemindedAt', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T.*Z$'
        then (data->>'lastRemindedAt')::timestamptz
      when coalesce(data->>'lastRemindedAt', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        then (data->>'lastRemindedAt')::date::timestamptz
      else last_reminded_at
    end,
    reminder_count = case
      when coalesce(data->>'reminderCount', '') ~ '^[0-9]+$' then (data->>'reminderCount')::integer
      else reminder_count
    end;

update public.invoice_drafts
set data = data || jsonb_build_object(
  'status', status,
  'amountPaid', amount_paid,
  'advanceReceived', advance_received,
  'dueDate', coalesce(due_date::text, ''),
  'paidAt', paid_at::text,
  'recurring', jsonb_build_object(
    'enabled', recurring_enabled,
    'frequency', recurring_frequency,
    'nextRunDate', coalesce(recurring_next_run_date::text, ''),
    'autoIncrementNumber', recurring_auto_increment_number
  ),
  'lastRemindedAt', coalesce(last_reminded_at::text, ''),
  'reminderCount', reminder_count
);

create index if not exists invoice_drafts_user_updated_idx
  on public.invoice_drafts (user_id, updated_at desc);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  plan text not null default 'free' check (plan in ('free', 'pro', 'business')),
  plan_status text not null default 'incomplete' check (plan_status in ('active', 'past_due', 'canceled', 'incomplete')),
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

alter table public.profiles
  add column if not exists plan_status text not null default 'incomplete' check (plan_status in ('active', 'past_due', 'canceled', 'incomplete')),
  add column if not exists valid_until timestamptz;

alter table public.profiles
  alter column plan_status set default 'incomplete';

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

grant select on public.profiles to authenticated;

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert to authenticated
  with check (
    auth.uid() = id
    and plan = 'free'
    and plan_status = 'incomplete'
    and valid_until is null
  );

drop policy if exists "profiles_insert_entitlement_guard" on public.profiles;
create policy "profiles_insert_entitlement_guard"
  on public.profiles as restrictive for insert to authenticated
  with check (
    auth.uid() = id
    and plan = 'free'
    and plan_status = 'incomplete'
    and valid_until is null
  );

drop policy if exists "profiles_update_own" on public.profiles;
revoke insert, update on public.profiles from public, anon;
revoke update on public.profiles from authenticated;
revoke update (plan, plan_status, valid_until) on public.profiles from authenticated, anon;
grant insert on public.profiles to authenticated;

create table if not exists public.rate_calculations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  inputs jsonb not null check (jsonb_typeof(inputs) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_name text not null default '',
  company_name text not null default '',
  email text not null default '',
  phone text not null default '',
  stage text not null default 'New' check (stage in ('New', 'Contacted', 'Proposal Sent', 'Won', 'Lost')),
  estimated_value numeric not null default 0,
  follow_up_date date,
  notes text not null default '',
  converted_invoice_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leads_estimated_value_check check (estimated_value >= 0)
);

create index if not exists leads_user_id_idx on public.leads (user_id);
create index if not exists leads_user_stage_idx on public.leads (user_id, stage);

alter table public.leads enable row level security;

drop policy if exists "leads_select_own" on public.leads;
create policy "leads_select_own"
  on public.leads for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "leads_insert_own" on public.leads;
create policy "leads_insert_own"
  on public.leads for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "leads_update_own" on public.leads;
create policy "leads_update_own"
  on public.leads for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "leads_delete_own" on public.leads;
create policy "leads_delete_own"
  on public.leads for delete to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.leads to authenticated;

create or replace function public.enforce_free_workspace_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  has_active_paid_plan boolean;
  saved_count bigint;
begin
  if auth.uid() is null or new.user_id <> auth.uid() then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.user_id::text, 0)
  );

  select
    p.plan in ('pro', 'business')
    and p.plan_status = 'active'
    and (p.valid_until is null or p.valid_until > now())
    into has_active_paid_plan
    from public.profiles p
    where p.id = new.user_id;

  if coalesce(has_active_paid_plan, false) then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.user_id = new.user_id then
    return new;
  end if;

  if tg_table_name = 'invoices' and exists (
    select 1 from public.invoices i where i.user_id = new.user_id
  ) then
    return new;
  end if;

  if tg_table_name = 'invoice_drafts' then
    if new.legacy_id is not null and exists (
      select 1
        from public.invoice_drafts d
        where d.user_id = new.user_id and d.legacy_id = new.legacy_id
    ) then
      return new;
    end if;
  end if;

  select
    (select count(*) from public.invoices i where i.user_id = new.user_id)
    + (select count(*) from public.invoice_drafts d where d.user_id = new.user_id)
    into saved_count;

  if saved_count >= 5 then
    raise exception using
      errcode = 'P0001',
      message = 'Free plan limit reached: up to 5 saved invoices and drafts are allowed. Upgrades are coming soon.';
  end if;

  return new;
end;
$$;

create or replace trigger invoices_set_updated_at
before update on public.invoices
for each row execute function public.set_updated_at();

create or replace trigger invoice_drafts_set_updated_at
before update on public.invoice_drafts
for each row execute function public.set_updated_at();

create or replace trigger rate_calculations_set_updated_at
before update on public.rate_calculations
for each row execute function public.set_updated_at();

create or replace trigger invoices_enforce_free_limit
before insert or update on public.invoices
for each row execute function public.enforce_free_workspace_limit();

create or replace trigger invoice_drafts_enforce_free_limit
before insert or update on public.invoice_drafts
for each row execute function public.enforce_free_workspace_limit();

alter table public.invoices enable row level security;
alter table public.invoice_drafts enable row level security;
alter table public.rate_calculations enable row level security;

drop policy if exists "invoices_select_own" on public.invoices;
create policy "invoices_select_own"
  on public.invoices for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "invoices_insert_own" on public.invoices;
create policy "invoices_insert_own"
  on public.invoices for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "invoices_update_own" on public.invoices;
create policy "invoices_update_own"
  on public.invoices for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "invoices_delete_own" on public.invoices;
create policy "invoices_delete_own"
  on public.invoices for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "invoice_drafts_select_own" on public.invoice_drafts;
create policy "invoice_drafts_select_own"
  on public.invoice_drafts for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "invoice_drafts_insert_own" on public.invoice_drafts;
create policy "invoice_drafts_insert_own"
  on public.invoice_drafts for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "invoice_drafts_update_own" on public.invoice_drafts;
create policy "invoice_drafts_update_own"
  on public.invoice_drafts for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "invoice_drafts_delete_own" on public.invoice_drafts;
create policy "invoice_drafts_delete_own"
  on public.invoice_drafts for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "rate_calculations_select_own" on public.rate_calculations;
create policy "rate_calculations_select_own"
  on public.rate_calculations for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "rate_calculations_insert_own" on public.rate_calculations;
create policy "rate_calculations_insert_own"
  on public.rate_calculations for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "rate_calculations_update_own" on public.rate_calculations;
create policy "rate_calculations_update_own"
  on public.rate_calculations for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "rate_calculations_delete_own" on public.rate_calculations;
create policy "rate_calculations_delete_own"
  on public.rate_calculations for delete to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.invoices to authenticated;
grant select, insert, update, delete on public.invoice_drafts to authenticated;
grant select, insert, update, delete on public.rate_calculations to authenticated;
