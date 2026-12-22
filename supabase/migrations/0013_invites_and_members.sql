-- ============================================================
-- 0013: owners invite people, and people can leave
-- ============================================================
--
--   * An owner makes invite links. Each works once, for 7 days, and only its
--     hash is stored. Opening one shows the household's name; joining takes a
--     second step.
--   * An owner can remove someone or hand the household over. Anyone else can
--     leave.
--   * Coming off allowed_emails, in any way, now also takes the profile out of
--     its household. What they recorded stays there, by a "Former member",
--     because the household can no longer read their profile. They can then
--     join or start another household like anyone new. Before, they kept their
--     place, so they could never be anywhere else.
--
-- allowed_emails stays the gate to all data (0010).
--
-- Idempotent: re-running it is harmless.

-- ------------------------------------------------------------
-- 1. A profile can be outside any household
-- ------------------------------------------------------------
alter table public.profiles alter column group_id drop not null;

-- People taken off the list before this migration.
update public.profiles p
set group_id = null
where p.group_id is not null
  and not exists (select 1 from public.allowed_emails a where lower(a.email) = lower(p.email));

-- ------------------------------------------------------------
-- 2. Invite links
-- ------------------------------------------------------------
-- In a schema the API doesn't expose.
create table if not exists private.invites (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  token_hash bytea not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index if not exists invites_group_id_idx on private.invites (group_id);
alter table private.invites enable row level security;
revoke all on private.invites from public, anon, authenticated;

create or replace function private.invite_hash(token text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.sha256(pg_catalog.convert_to(token, 'UTF8'))
$$;
revoke execute on function private.invite_hash(text) from public, anon, authenticated;

-- ------------------------------------------------------------
-- 3. The allow-list decides who is in a household
-- ------------------------------------------------------------
-- Replaces 0012's: the owner follows, as before, and now the profile does too.
create or replace function private.allowed_emails_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid;
begin
  if tg_op = 'INSERT' then
    update public.profiles p
    set group_id = new.group_id
    where lower(p.email) = lower(new.email) and p.group_id is null;
    perform private.ensure_owner(p.group_id)
    from public.profiles p
    where lower(p.email) = lower(new.email);
    return null;
  end if;

  -- The same address can be listed twice, in different letter case.
  if exists (select 1 from public.allowed_emails a where lower(a.email) = lower(old.email)) then
    return null;
  end if;
  for household in
    select p.group_id from public.profiles p
    where lower(p.email) = lower(old.email) and p.group_id is not null
  loop
    update public.profiles p
    set group_id = null
    where lower(p.email) = lower(old.email) and p.group_id = household;
    -- They may have kept a link, which would let them back in.
    delete from private.invites i where i.group_id = household;
    perform private.ensure_owner(household);
  end loop;
  return null;
end;
$$;

-- As in 0012, and for an account that has been in a household before.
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
  where u.id = account
  on conflict (id) do update
    set group_id = excluded.group_id
    where profiles.group_id is null;
  perform private.ensure_owner(household);
end;
$$;

-- ------------------------------------------------------------
-- 4. Signing in
-- ------------------------------------------------------------
-- As in 0012, but while any invite is open an account is created for whoever
-- signs in: the database can't tell yet who was sent the link. Without a
-- household, that account sees nothing and can do nothing but accept an invite.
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
  elsif new.email is null
    or not (
      public.signup_open()
      or exists (select 1 from private.invites i where i.expires_at > now())
    )
  then
    -- Hard gate: no account is created.
    raise exception 'Email % is not authorized for Spencer', new.email
      using errcode = 'check_violation';
  end if;
  -- Otherwise an account without a profile, until create_household() or accept_invite().
  return new;
end;
$$;

-- As in 0012, but someone who left or was removed is like anyone new.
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
  -- One at a time per account, with create_household() and accept_invite().
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(account::text, 12));

  if private.current_group_id() is not null then
    return 'member';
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

-- ------------------------------------------------------------
-- 5. What an owner can do
-- ------------------------------------------------------------
-- The caller's household, if they own it. Locks it until the transaction ends,
-- so that two changes to who is in it can't cross.
create or replace function private.require_owner()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid;
begin
  select g.id into household
  from public.groups g
  where g.id = private.current_group_id() and g.owner_id = auth.uid()
  for update;
  if household is null then
    raise exception 'Not authorized' using errcode = 'insufficient_privilege';
  end if;
  return household;
end;
$$;
revoke execute on function private.require_owner() from public, anon, authenticated;

-- Returns the link's token. This is the only time it can be read.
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
  delete from private.invites i where i.expires_at <= now();
  if (select count(*) from private.invites i where i.group_id = household) >= 10 then
    raise exception 'You have 10 open invite links. Cancel one first.' using errcode = 'invalid_parameter_value';
  end if;
  insert into private.invites (group_id, token_hash) values (household, private.invite_hash(token));
  return token;
end;
$$;

create or replace function public.open_invites()
returns table (id uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid := private.require_owner();
begin
  return query
    select i.id, i.expires_at
    from private.invites i
    where i.group_id = household and i.expires_at > now()
    order by i.created_at;
end;
$$;

create or replace function public.cancel_invite(invite uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid := private.require_owner();
begin
  -- Already used or cancelled is fine: either way the link no longer works.
  delete from private.invites i where i.id = invite and i.group_id = household;
end;
$$;

create or replace function public.remove_member(member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid := private.require_owner();
  address text;
  admin boolean;
begin
  if member = auth.uid() then
    raise exception 'You can''t remove yourself' using errcode = 'invalid_parameter_value';
  end if;
  select a.email, a.is_admin into address, admin
  from public.profiles p
  join public.allowed_emails a on lower(a.email) = lower(p.email)
  where p.id = member and p.group_id = household
  order by a.is_admin desc
  limit 1;
  if address is null then
    raise exception 'They aren''t in your household' using errcode = 'no_data_found';
  end if;
  if admin then
    raise exception 'You can''t remove an admin' using errcode = 'invalid_parameter_value';
  end if;
  delete from public.allowed_emails a where lower(a.email) = lower(address);
end;
$$;

create or replace function public.hand_over_household(member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid := private.require_owner();
begin
  update public.groups g
  set owner_id = member
  where g.id = household
    and exists (select 1 from public.profiles p where p.id = member and p.group_id = household);
  if not found then
    raise exception 'They aren''t in your household' using errcode = 'no_data_found';
  end if;
end;
$$;

-- ------------------------------------------------------------
-- 6. What everyone else can do
-- ------------------------------------------------------------
create or replace function public.leave_household()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid := private.current_group_id();
  owner uuid;
begin
  select g.owner_id into owner from public.groups g where g.id = household for update;
  -- Again, now that nobody else can change it.
  if household is null or private.current_group_id() is distinct from household then
    raise exception 'Not authorized' using errcode = 'insufficient_privilege';
  end if;
  if public.is_admin() then
    raise exception 'An admin can''t leave their household' using errcode = 'invalid_parameter_value';
  end if;
  if owner = auth.uid() then
    if exists (select 1 from public.profiles p where p.group_id = household and p.id <> owner) then
      raise exception 'Hand the household over to someone else first' using errcode = 'invalid_parameter_value';
    end if;
    raise exception 'You''re the only one in this household' using errcode = 'invalid_parameter_value';
  end if;
  delete from public.allowed_emails a
  using public.profiles p
  where p.id = auth.uid() and lower(a.email) = lower(p.email);
end;
$$;

-- The household a link leads to, or no row if the link doesn't work. Whoever
-- holds the link may ask, before signing in too.
create or replace function public.invite_household(token text)
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.name
  from private.invites i
  join public.groups g on g.id = i.group_id
  where i.token_hash = private.invite_hash(token) and i.expires_at > now()
$$;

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
  insert into public.allowed_emails (email, group_id)
  select lower(u.email), household from auth.users u where u.id = account;
  perform private.create_profile(account, household);
end;
$$;

revoke execute on function
  public.create_invite(),
  public.open_invites(),
  public.cancel_invite(uuid),
  public.remove_member(uuid),
  public.hand_over_household(uuid),
  public.leave_household(),
  public.invite_household(text),
  public.accept_invite(text)
from public, anon, authenticated;
grant execute on function public.invite_household(text) to anon, authenticated;
grant execute on function
  public.create_invite(),
  public.open_invites(),
  public.cancel_invite(uuid),
  public.remove_member(uuid),
  public.hand_over_household(uuid),
  public.leave_household(),
  public.accept_invite(text)
to authenticated;

-- ------------------------------------------------------------
-- 7. Reports name former members the way the app does
-- ------------------------------------------------------------
create or replace view reporting.spendings
with (security_invoker = true) as
select
  s.id,
  s.spent_on,
  s.amount,
  s.category as category_key,
  coalesce(c.label, s.category) as category_label,
  s.bucket::text as bucket,
  s.user_id as member_id,
  -- No row to read: they are no longer in the household.
  case when p.id is null then 'Former member' else p.display_name end as member_name,
  s.description,
  s.created_at
from public.spendings s
left join public.categories c
  on c.group_id = s.group_id
 and c.kind = 'expense'
 and c.key = s.category
left join public.profiles p
  on p.id = s.user_id;
