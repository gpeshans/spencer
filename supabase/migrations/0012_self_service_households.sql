-- ============================================================
-- 0012: anyone can start a household, once an admin opens sign-up
-- ============================================================
--
-- Until now only an admin could create a household. From here:
--   * sign-up is closed or open. It starts closed, which is how it was before:
--     only addresses on allowed_emails get an account;
--   * while it's open, anyone gets an account, but no profile, so every policy
--     still hides everything from them. create_household() then gives them a
--     household of their own and puts them on allowed_emails for it;
--   * each household has an owner, who can change its settings.
--
-- allowed_emails stays the gate to all data (0010). Someone taken off it can't
-- let themselves back in: they still have a profile, and create_household() is
-- only for accounts without one.
--
-- Idempotent: re-running it is harmless.

-- ------------------------------------------------------------
-- 1. Is sign-up open?
-- ------------------------------------------------------------
-- One row, in a schema the API doesn't expose.
create table if not exists private.settings (
  only_row    boolean primary key default true check (only_row),
  signup_open boolean not null default false
);
alter table private.settings enable row level security;
revoke all on private.settings from public, anon, authenticated;
insert into private.settings default values on conflict do nothing;

-- The login page asks before anyone has signed in.
create or replace function public.signup_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.signup_open from private.settings s), false)
$$;

create or replace function public.admin_set_signup_open(is_open boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update private.settings set signup_open = is_open where only_row;
end;
$$;

-- ------------------------------------------------------------
-- 2. Each household has an owner
-- ------------------------------------------------------------
alter table public.groups
  add column if not exists owner_id uuid references public.profiles (id) on delete set null;

-- Keeps the owner if they are still an allow-listed member. Otherwise it's an
-- admin in the household, or else whoever joined first, or nobody.
create or replace function private.ensure_owner(household uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  with members as (
    select p.id, p.created_at, a.is_admin
    from public.profiles p
    join public.allowed_emails a on lower(a.email) = lower(p.email)
    where p.group_id = household
  )
  update public.groups g
  set owner_id = (select m.id from members m order by m.is_admin desc, m.created_at, m.id limit 1)
  where g.id = household
    and not exists (select 1 from members m where m.id = g.owner_id)
$$;
revoke execute on function private.ensure_owner(uuid) from public, anon, authenticated;

select private.ensure_owner(g.id) from public.groups g;

-- Someone taken off the list stops being the owner; someone put back on it
-- becomes the owner if there is none.
create or replace function private.allowed_emails_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  address text := case when tg_op = 'DELETE' then old.email else new.email end;
begin
  perform private.ensure_owner(p.group_id)
  from public.profiles p
  where lower(p.email) = lower(address);
  return null;
end;
$$;
revoke execute on function private.allowed_emails_owner() from public, anon, authenticated;

drop trigger if exists allowed_emails_owner on public.allowed_emails;
create trigger allowed_emails_owner
  after insert or delete on public.allowed_emails
  for each row execute function private.allowed_emails_owner();

-- ------------------------------------------------------------
-- 3. Signing up
-- ------------------------------------------------------------
-- The account's profile, with the name and picture from Google (as in 0001).
create or replace function private.create_profile(account uuid, household uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, group_id, email, display_name, avatar_url)
  select
    u.id,
    household,
    u.email,
    coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', u.email),
    u.raw_user_meta_data ->> 'avatar_url'
  from auth.users u
  where u.id = account;
  perform private.ensure_owner(household);
end;
$$;
revoke execute on function private.create_profile(uuid, uuid) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_group uuid;
begin
  select a.group_id into target_group
  from public.allowed_emails a
  where lower(a.email) = lower(new.email)
  limit 1;

  if target_group is not null then
    perform private.create_profile(new.id, target_group);
  elsif new.email is null or not public.signup_open() then
    -- Hard gate: no account is created.
    raise exception 'Email % is not authorized for Spencer', new.email
      using errcode = 'check_violation';
  end if;
  -- Otherwise an account without a profile, until create_household().
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- What a signed-in account can do next:
--   member   use the app
--   setup    create a household
--   refused  nothing: taken off the list, or sign-up has closed again
-- An account that was put on the list after it was created joins here, because
-- the sign-up trigger has already run for it.
create or replace function public.finish_sign_in()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  account uuid := auth.uid();
  target_group uuid;
begin
  if account is null then
    return 'refused';
  end if;
  -- One at a time per account, with create_household().
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(account::text, 12));

  if private.current_group_id() is not null then
    return 'member';
  end if;
  if exists (select 1 from public.profiles p where p.id = account) then
    return 'refused';
  end if;

  select a.group_id into target_group
  from auth.users u
  join public.allowed_emails a on lower(a.email) = lower(u.email)
  where u.id = account
  limit 1;
  if target_group is not null then
    perform private.create_profile(account, target_group);
    return 'member';
  end if;

  return case when public.signup_open() then 'setup' else 'refused' end;
end;
$$;

-- Reports set it as the session's time zone, so Postgres must know it.
create or replace function private.require_time_zone(zone text)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = zone) then
    raise exception 'Unknown time zone' using errcode = 'invalid_parameter_value';
  end if;
end;
$$;
revoke execute on function private.require_time_zone(text) from public, anon, authenticated;

-- A household for an account that has none, with the caller as its owner.
create or replace function public.create_household(
  new_name text,
  new_currency text,
  new_locale text,
  new_time_zone text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  account uuid := auth.uid();
  created uuid;
begin
  -- Also adds them to a household that has listed them since, so that they
  -- don't end up in a second one.
  case public.finish_sign_in()
    when 'member' then
      raise exception 'You already have a household' using errcode = 'unique_violation';
    when 'refused' then
      raise exception 'Not authorized' using errcode = 'insufficient_privilege';
    else
      null;
  end case;
  perform private.require_time_zone(new_time_zone);

  insert into public.groups (name, currency, locale, time_zone)
  values (btrim(new_name), new_currency, new_locale, new_time_zone)
  returning id into created;
  perform private.seed_household(created);
  insert into public.allowed_emails (email, group_id)
  select lower(u.email), created from auth.users u where u.id = account;
  perform private.create_profile(account, created);
  return created;
end;
$$;

-- The owner changes their own household's settings.
create or replace function public.owner_save_household(
  new_name text,
  new_currency text,
  new_locale text,
  new_time_zone text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_time_zone(new_time_zone);
  update public.groups g
  set name = btrim(new_name), currency = new_currency, locale = new_locale, time_zone = new_time_zone
  where g.id = private.current_group_id() and g.owner_id = auth.uid();
  if not found then
    raise exception 'Not authorized' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

revoke execute on function
  public.signup_open(),
  public.admin_set_signup_open(boolean),
  public.finish_sign_in(),
  public.create_household(text, text, text, text),
  public.owner_save_household(text, text, text, text)
from public, anon, authenticated;
grant execute on function public.signup_open() to anon, authenticated;
grant execute on function
  public.admin_set_signup_open(boolean),
  public.finish_sign_in(),
  public.create_household(text, text, text, text),
  public.owner_save_household(text, text, text, text)
to authenticated;
