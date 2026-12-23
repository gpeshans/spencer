-- ============================================================
-- 0018: people can delete their account, or a household they are alone in
-- ============================================================
--
--   * Whoever deletes their account is gone from auth.users and profiles, with
--     their name, address, sessions and reports. What they recorded stays in
--     the household, by a "Former member", as when they leave (0013).
--   * The last one in a household takes it along, with everything in it.
--   * An owner with others in the household hands it over first, and an admin
--     can't go: both as with leaving.
--
-- What reports have cost stays too (report_llm_calls, without a name), because
-- the daily budget counts it.
--
-- Idempotent: re-running it is harmless.

-- ------------------------------------------------------------
-- 1. What someone recorded doesn't hold on to their account
-- ------------------------------------------------------------
alter table public.income
  drop constraint if exists income_created_by_fkey,
  add constraint income_created_by_fkey
    foreign key (created_by) references public.profiles (id) on delete set null;

-- Spendings keep the id, which then leads to nobody. Setting it to null would be
-- an update, and those give a spending the bucket its category has today (0009):
-- the household's past months would change.
alter table public.spendings drop constraint if exists spendings_user_id_fkey;
comment on column public.spendings.user_id is
  'The account that recorded it. There is no foreign key, because the account may be gone (0018).';

-- ------------------------------------------------------------
-- 2. An account that is gone can't come back into a household
-- ------------------------------------------------------------
-- As in 0013, but a deleted account's last access token works for up to an hour,
-- and with it create_household() would leave a household without anyone in it.
create or replace function private.create_profile(account uuid, household uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users u where u.id = account) then
    raise exception 'Not authorized' using errcode = 'insufficient_privilege';
  end if;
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
-- 3. Deleting
-- ------------------------------------------------------------
-- The caller's household, with everything in it. They keep their account, and can
-- join or start another household like anyone new.
create or replace function public.delete_household()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid := private.require_owner();
begin
  if public.is_admin() then
    raise exception 'An admin can''t delete their household' using errcode = 'invalid_parameter_value';
  end if;
  if exists (select 1 from public.profiles p where p.group_id = household and p.id <> auth.uid()) then
    raise exception 'You''re not the only one in this household' using errcode = 'invalid_parameter_value';
  end if;

  -- One by one, and not by the foreign keys, so that nothing else can delete a
  -- household by accident.
  delete from public.report_events e where e.group_id = household;
  delete from public.report_templates t where t.group_id = household;
  delete from public.report_runs r where r.group_id = household;
  delete from public.spendings s where s.group_id = household;
  delete from public.income i where i.group_id = household;
  delete from public.bucket_targets b where b.group_id = household;
  delete from public.categories c where c.group_id = household;
  -- Takes the caller out of it (0013), and whoever was listed but never came.
  delete from public.allowed_emails a where a.group_id = household;
  delete from public.groups g where g.id = household;
end;
$$;

-- The caller's account. Whether they may leave their household is up to the two
-- functions that take them out of it.
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account uuid := auth.uid();
  household uuid;
begin
  if account is null then
    raise exception 'Not authorized' using errcode = 'insufficient_privilege';
  end if;
  -- One at a time per account, with create_household() and accept_invite().
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(account::text, 12));

  household := private.current_group_id();
  if exists (select 1 from public.profiles p where p.group_id = household and p.id <> account) then
    perform public.leave_household();
  elsif household is not null then
    perform public.delete_household();
  end if;
  delete from auth.users u where u.id = account;
end;
$$;

revoke execute on function public.delete_household(), public.delete_account() from public, anon, authenticated;
grant execute on function public.delete_household(), public.delete_account() to authenticated;
