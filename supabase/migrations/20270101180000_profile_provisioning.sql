-- Phase 6B: automatic profile provisioning for new auth users + backfill.
--
-- Safe defaults only: plan = 'free', plan_status = 'incomplete', valid_until = NULL.
-- This function never grants Pro/Business and never updates an existing profile.
-- The ON CONFLICT DO NOTHING makes the trigger and the backfill idempotent and
-- race-safe (concurrent signups for the same id cannot create duplicates).

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, plan, plan_status)
  values (new.id, coalesce(new.email, ''), 'free', 'incomplete')
  on conflict (id) do nothing;

  return new;
end;
$$;

-- Trigger function only; it is not intended to be called directly by clients.
revoke execute on function public.handle_new_user() from public;
revoke execute on function public.handle_new_user() from authenticated, anon;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Backfill existing auth users who do not yet have a profile.
-- Idempotent (WHERE NOT EXISTS + ON CONFLICT) and additive only: existing rows,
-- including any Pro/Business or subscription data, are never modified.
insert into public.profiles (id, email, plan, plan_status)
select u.id, coalesce(u.email, ''), 'free', 'incomplete'
from auth.users u
where not exists (
  select 1
  from public.profiles p
  where p.id = u.id
)
on conflict (id) do nothing;