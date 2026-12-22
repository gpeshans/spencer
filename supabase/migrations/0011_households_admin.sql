-- ============================================================
-- 0011: several households, managed from the app by an admin
-- ============================================================
--
-- Until now sign-up put everyone in the oldest household, so allow-listing an
-- address of another family would have shown them this one's data. From here:
--   * each allow-list entry names the household its owner joins;
--   * each household has its own locale and time zone, next to its currency;
--   * an allow-list entry can be an admin's. Admins create households and add
--     or remove people, through the functions below. They get no new access to
--     any household's spendings or income: no RLS policy changes here.
--
-- The first admin is set by hand, in the SQL editor:
--   update public.allowed_emails set is_admin = true where lower(email) = lower('you@example.com');
--
-- Idempotent: re-running it is harmless.

-- ------------------------------------------------------------
-- 1. Household settings
-- ------------------------------------------------------------
alter table public.groups
  add column if not exists locale text not null default 'de-DE',
  add column if not exists time_zone text not null default 'Europe/Berlin';

-- NOT VALID, like 0009's: enforced on every new and updated row.
alter table public.groups drop constraint if exists groups_name_len;
alter table public.groups
  add constraint groups_name_len check (char_length(btrim(name)) between 1 and 80) not valid;
alter table public.groups drop constraint if exists groups_currency_code;
alter table public.groups
  add constraint groups_currency_code check (currency ~ '^[A-Z]{3}$') not valid;
alter table public.groups drop constraint if exists groups_locale_tag;
alter table public.groups
  add constraint groups_locale_tag check (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$') not valid;
alter table public.groups drop constraint if exists groups_time_zone_len;
alter table public.groups
  add constraint groups_time_zone_len check (char_length(time_zone) between 1 and 64) not valid;

-- ------------------------------------------------------------
-- 2. The allow-list says which household, and who is an admin
-- ------------------------------------------------------------
-- The oldest household, for an address added by hand without naming one.
create or replace function private.default_group_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.groups order by created_at asc limit 1
$$;
revoke execute on function private.default_group_id() from public, anon, authenticated;

alter table public.allowed_emails
  add column if not exists group_id uuid references public.groups (id),
  add column if not exists is_admin boolean not null default false;

-- People who have signed in keep their household; everyone else would have
-- joined the oldest one.
update public.allowed_emails a
set group_id = coalesce(
  (select p.group_id from public.profiles p where lower(p.email) = lower(a.email) limit 1),
  private.default_group_id()
)
where a.group_id is null;

alter table public.allowed_emails
  alter column group_id set default private.default_group_id(),
  alter column group_id set not null;

-- Sign-up: as in 0001, but into the household the allow-list names.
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

  -- Hard gate: no unauthorized account, session or profile is ever created.
  if target_group is null then
    raise exception 'Email % is not authorized for Spencer', new.email
      using errcode = 'check_violation';
  end if;

  insert into public.profiles (id, group_id, email, display_name, avatar_url)
  values (
    new.id,
    target_group,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      new.email
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ------------------------------------------------------------
-- 3. What a new household starts with
-- ------------------------------------------------------------
-- The defaults of 0004 (targets) and 0005 (categories).
create or replace function private.seed_household(household uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.bucket_targets (group_id, bucket, target_pct)
  values
    (household, 'needs', 20),
    (household, 'wants', 10),
    (household, 'savings', 40),
    (household, 'emergency', 30)
  on conflict (group_id, bucket) do nothing;

  insert into public.categories (group_id, kind, key, label, icon_name, color, bucket, sort)
  select household, s.kind, s.key, s.label, s.icon_name, s.color, s.bucket::public.bucket, s.sort
  from (values
    ('expense', 'groceries',     'Groceries',     'shopping-cart',    '#2f9e44', 'needs',      10),
    ('expense', 'dining',        'Dining',        'utensils-crossed', '#e8590c', 'wants',      20),
    ('expense', 'transport',     'Transport',     'car',              '#1c7ed6', 'needs',      30),
    ('expense', 'housing',       'Housing',       'house',            '#6741d9', 'needs',      40),
    ('expense', 'utilities',     'Utilities',     'zap',              '#f59f00', 'needs',      50),
    ('expense', 'health',        'Health',        'heart-pulse',      '#e03131', 'needs',      60),
    ('expense', 'shopping',      'Shopping',      'shopping-bag',     '#e64980', 'wants',      70),
    ('expense', 'entertainment', 'Entertainment', 'clapperboard',     '#ae3ec9', 'wants',      80),
    ('expense', 'kids',          'Kids',          'baby',             '#9c6644', 'needs',      90),
    ('expense', 'travel',        'Travel',        'plane',            '#15aabf', 'wants',     100),
    ('expense', 'savings',       'Savings',       'piggy-bank',       '#099268', 'savings',   110),
    ('expense', 'investments',   'Investments',   'trending-up',      '#3b5bdb', 'savings',   120),
    ('expense', 'emergency',     'Emergency',     'umbrella',         '#c2255c', 'emergency', 130),
    ('expense', 'other',         'Other',         'more-horizontal',  '#868e96', 'wants',     140),
    ('income',  'salary',        'Salary',        'wallet',           '#2f9e44', null,         10),
    ('income',  'bonus',         'Bonus',         'gift',             '#ae3ec9', null,         20),
    ('income',  'rental',        'Rental',        'building-2',       '#1c7ed6', null,         30),
    ('income',  'investments',   'Investments',   'trending-up',      '#f59f00', null,         40),
    ('income',  'other',         'Other',         'coins',            '#868e96', null,         50)
  ) as s(kind, key, label, icon_name, color, bucket, sort)
  on conflict (group_id, kind, key) do nothing;
$$;
revoke execute on function private.seed_household(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------
-- 4. Admin functions, called by the app through the API
-- ------------------------------------------------------------
-- They run as their owner because allowed_emails is closed to the API (0002)
-- and groups is read-only (0007). Each one therefore checks the caller first.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.allowed_emails a on lower(a.email) = lower(p.email)
    where p.id = auth.uid() and a.is_admin
  )
$$;

create or replace function private.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = 'insufficient_privilege';
  end if;
end;
$$;
revoke execute on function private.require_admin() from public, anon, authenticated;

-- Every household with its settings and the people on the allow-list. No
-- spendings, no income.
create or replace function public.admin_households()
returns table (id uuid, name text, currency text, locale text, time_zone text, people jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return query
    select g.id, g.name, g.currency, g.locale, g.time_zone,
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'email', a.email,
              'name', p.display_name,
              'joined', p.id is not null,
              'isAdmin', a.is_admin
            )
            order by p.created_at nulls last, a.email
          )
          from public.allowed_emails a
          left join public.profiles p on lower(p.email) = lower(a.email)
          -- Someone who has signed in is where their profile is.
          where coalesce(p.group_id, a.group_id) = g.id
        ),
        '[]'::jsonb
      )
    from public.groups g
    order by g.created_at;
end;
$$;

-- Creates a household (household is null) or changes its settings.
create or replace function public.admin_save_household(
  household uuid,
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
  saved uuid;
begin
  perform private.require_admin();
  -- Reports set it as the session's time zone, so Postgres must know it.
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = new_time_zone) then
    raise exception 'Unknown time zone' using errcode = 'invalid_parameter_value';
  end if;

  if household is null then
    insert into public.groups (name, currency, locale, time_zone)
    values (btrim(new_name), new_currency, new_locale, new_time_zone)
    returning groups.id into saved;
    perform private.seed_household(saved);
  else
    update public.groups g
    set name = btrim(new_name), currency = new_currency, locale = new_locale, time_zone = new_time_zone
    where g.id = household
    returning g.id into saved;
    if saved is null then
      raise exception 'Household not found' using errcode = 'no_data_found';
    end if;
  end if;
  return saved;
end;
$$;

-- Allow-lists an address for a household. Someone who has signed in before can
-- only come back to the household their spendings are in.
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
  if not exists (select 1 from public.groups g where g.id = household) then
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

  insert into public.allowed_emails (email, group_id) values (address, household);
end;
$$;

-- Ends someone's access at once (0010). Their history stays.
create or replace function public.admin_remove_person(old_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and lower(p.email) = lower(btrim(old_email))
  ) then
    raise exception 'You can''t remove yourself' using errcode = 'invalid_parameter_value';
  end if;
  delete from public.allowed_emails a where lower(a.email) = lower(btrim(old_email));
end;
$$;

revoke execute on function
  public.is_admin(),
  public.admin_households(),
  public.admin_save_household(uuid, text, text, text, text),
  public.admin_add_person(uuid, text),
  public.admin_remove_person(text)
from public, anon, authenticated;
grant execute on function
  public.is_admin(),
  public.admin_households(),
  public.admin_save_household(uuid, text, text, text, text),
  public.admin_add_person(uuid, text),
  public.admin_remove_person(text)
to authenticated;
