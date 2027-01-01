alter table public.profiles
  alter column plan_status set default 'incomplete';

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
