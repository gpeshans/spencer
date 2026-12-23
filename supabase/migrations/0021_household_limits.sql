-- 0021_household_limits.sql
--
-- Limits for each household, so that once sign-up is open nobody can use up
-- what everyone shares:
--   * a daily number of reports, passed in by the app (reports.config.ts);
--   * 500 new entries a day: spendings, income and categories;
--   * 10 people;
--   * and sign-up closes by itself at 50 households, until an admin raises that.
--
-- The last three are columns of private.settings. Nothing that exists is
-- changed or removed, also not in a household that is over a limit already.
--
-- Idempotent. The app from before this migration keeps working with it, so
-- apply it first and deploy the new code after.

-- ------------------------------------------------------------
-- 1. The limits
-- ------------------------------------------------------------
alter table private.settings
  add column if not exists max_households      integer not null default 50 check (max_households > 0),
  add column if not exists max_people          integer not null default 10 check (max_people > 0),
  add column if not exists max_entries_per_day integer not null default 500 check (max_entries_per_day > 0);

-- ------------------------------------------------------------
-- 2. Counting what is used in a day
-- ------------------------------------------------------------
-- A count of its own, and not of the rows themselves, because those can be
-- deleted, with their household or account if need be, and would then free up
-- the limit. No foreign keys for the same reason. A day is a UTC day.
create table if not exists private.daily_usage (
  day     date not null,
  kind    text not null,
  used_by text not null,
  uses    integer not null,
  primary key (day, kind, used_by)
);
alter table private.daily_usage enable row level security;
revoke all on private.daily_usage from public, anon, authenticated;

-- Counts one use, or refuses it with the message once there have been `most`
-- today. One statement checks and counts, so uses at the same moment can't
-- pass the limit together. PT429 makes the Data API answer with status 429.
create or replace function private.use_today(what text, who text, most integer, refusal text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date;
  so_far integer;
begin
  insert into private.daily_usage as u (day, kind, used_by, uses)
  select today, what, who, 1 where most > 0
  on conflict (day, kind, used_by) do update set uses = u.uses + 1 where u.uses < most
  returning u.uses into so_far;

  if so_far is null then
    raise exception using errcode = 'PT429', message = refusal;
  end if;
  -- Earlier days are of no use any more. Skipping what someone else is clearing
  -- right now keeps two of these from waiting for each other.
  if so_far = 1 then
    delete from private.daily_usage u
    where u.ctid = any (array(
      select old.ctid from private.daily_usage old where old.day < today for update skip locked
    ));
  end if;
end;
$$;
revoke execute on function private.use_today(text, text, integer, text) from public, anon, authenticated;

-- ------------------------------------------------------------
-- 3. Reports
-- ------------------------------------------------------------
-- Counts the start of a report, or refuses it. It counts for the household and
-- for the person, so that neither a new household nor a new account starts at
-- zero again on the same day. The person is a hash of their address: it is the
-- only thing that a deleted account and the next one have in common.
create or replace function public.use_report(person uuid, household uuid, per_day integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  refusal text := format('Your household can make %s reports a day. Try again tomorrow.', per_day);
  address_hash text;
begin
  select encode(pg_catalog.sha256(pg_catalog.convert_to(lower(u.email), 'UTF8')), 'hex')
  into strict address_hash
  from auth.users u
  where u.id = person;

  perform private.use_today('household_report', household::text, per_day, refusal);
  perform private.use_today('person_report', address_hash, per_day, refusal);
end;
$$;
-- Only the server starts reports.
revoke execute on function public.use_report(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.use_report(uuid, uuid, integer) to service_role;

-- ------------------------------------------------------------
-- 4. New entries
-- ------------------------------------------------------------
create or replace function private.count_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  most integer := (select s.max_entries_per_day from private.settings s);
begin
  perform private.use_today(
    'entry', new.group_id::text, most,
    format('Your household can add %s entries a day. Try again tomorrow.', most)
  );
  return new;
end;
$$;
revoke execute on function private.count_entry() from public, anon, authenticated;

-- Only what people add to their own household counts. An import in the SQL
-- editor has nobody signed in, and the categories that a household starts with
-- are there before anyone is in it. A row for another household is left to the
-- policies, which refuse it.
drop trigger if exists spendings_count_entry on public.spendings;
create trigger spendings_count_entry
  before insert on public.spendings
  for each row when (new.group_id = private.current_group_id())
  execute function private.count_entry();
drop trigger if exists income_count_entry on public.income;
create trigger income_count_entry
  before insert on public.income
  for each row when (new.group_id = private.current_group_id())
  execute function private.count_entry();
drop trigger if exists categories_count_entry on public.categories;
create trigger categories_count_entry
  before insert on public.categories
  for each row when (new.group_id = private.current_group_id())
  execute function private.count_entry();

-- ------------------------------------------------------------
-- 5. People in a household
-- ------------------------------------------------------------
-- Refuses once the household is full. The caller has locked its row in
-- public.groups, so two people can't take the last place. Whoever is listed but
-- hasn't signed in yet has a place too.
create or replace function private.require_place(household uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  most integer := (select s.max_people from private.settings s);
begin
  if (select count(*) from public.allowed_emails a where a.group_id = household) >= most then
    raise exception 'This household is full: it can have % people.', most using errcode = 'invalid_parameter_value';
  end if;
end;
$$;
revoke execute on function private.require_place(uuid) from public, anon, authenticated;

-- As in 0013, and refused while the household is full.
create or replace function public.create_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid := private.require_owner();
  -- Two random UUIDs: 244 random bits.
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform private.require_place(household);
  delete from private.invites i where i.expires_at <= now();
  if (select count(*) from private.invites i where i.group_id = household) >= 10 then
    raise exception 'You have 10 open invite links. Cancel one first.' using errcode = 'invalid_parameter_value';
  end if;
  insert into private.invites (group_id, token_hash) values (household, private.invite_hash(token));
  return token;
end;
$$;

-- As in 0013, and refused while the household is full. The link stays good.
create or replace function public.accept_invite(token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account uuid := auth.uid();
  -- Also adds them to a household that has listed them since.
  status text := public.finish_sign_in();
  household uuid;
begin
  if account is null then
    raise exception 'Not authorized' using errcode = 'insufficient_privilege';
  end if;
  select i.id into household from public.invite_household(token) i;

  if household is not null and status = 'member' then
    if private.current_group_id() = household then
      return;  -- Already in it; the link stays good for someone else.
    end if;
    raise exception 'You already belong to another household' using errcode = 'unique_violation';
  end if;

  perform 1 from public.groups g where g.id = household for update;
  delete from private.invites i
  where i.token_hash = private.invite_hash(token) and i.expires_at > now();
  if not found then
    raise exception 'This invite link no longer works. Ask for a new one.' using errcode = 'no_data_found';
  end if;
  perform private.require_place(household);
  insert into public.allowed_emails (email, group_id)
  select lower(u.email), household from auth.users u where u.id = account;
  perform private.create_profile(account, household);
end;
$$;

-- As in 0011, and refused while the household is full.
create or replace function public.admin_add_person(household uuid, new_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  address text := lower(btrim(new_email));
  current_household text;
begin
  perform private.require_admin();
  if address is null or char_length(address) > 254 or address !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address' using errcode = 'invalid_parameter_value';
  end if;
  perform 1 from public.groups g where g.id = household for update;
  if not found then
    raise exception 'Household not found' using errcode = 'no_data_found';
  end if;

  select g.name into current_household
  from public.profiles p
  join public.groups g on g.id = p.group_id
  where lower(p.email) = address and p.group_id <> household
  limit 1;
  if found then
    raise exception 'They already belong to %', current_household using errcode = 'unique_violation';
  end if;

  select g.name into current_household
  from public.allowed_emails a
  join public.groups g on g.id = a.group_id
  where lower(a.email) = address
  limit 1;
  if found then
    raise exception 'Already added to %', current_household using errcode = 'unique_violation';
  end if;

  perform private.require_place(household);
  insert into public.allowed_emails (email, group_id) values (address, household);
end;
$$;

-- ------------------------------------------------------------
-- 6. How many households sign-up makes
-- ------------------------------------------------------------
-- Whether someone new can start a household: an admin has opened sign-up, and
-- there is room. Everything that asks this (0012, 0013) closes with it.
create or replace function public.signup_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select s.signup_open and (select count(*) from public.groups) < s.max_households
      from private.settings s
    ),
    false
  )
$$;

-- As in 0012, one at a time, so that two people can't start the last household.
-- An admin can still make one when there is no more room.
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
  perform 1 from private.settings for update;
  -- Also adds them to a household that has listed them since, so that they
  -- don't end up in a second one.
  case public.finish_sign_in()
    when 'member' then
      raise exception 'You already have a household' using errcode = 'unique_violation';
    when 'refused' then
      raise exception 'Sign-up is closed right now. Ask your family for an invite link.'
        using errcode = 'insufficient_privilege';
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

-- What the Households screen shows: the admin's switch by itself, and the limit.
create or replace function public.admin_signup()
returns table (is_open boolean, max_households integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return query select s.signup_open, s.max_households from private.settings s;
end;
$$;

create or replace function public.admin_set_max_households(new_max integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if new_max is null or new_max < 1 then
    raise exception 'Enter a number of households, 1 or more' using errcode = 'invalid_parameter_value';
  end if;
  update private.settings set max_households = new_max where only_row;
end;
$$;

revoke execute on function public.admin_signup(), public.admin_set_max_households(integer) from public, anon, authenticated;
grant execute on function public.admin_signup(), public.admin_set_max_households(integer) to authenticated;
