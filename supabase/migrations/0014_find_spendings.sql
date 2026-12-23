-- ============================================================
-- 0014: find spendings
--
-- The Spendings page searches, filters and pages through everything the
-- household has spent. The filter lives here once, for two questions: which
-- spendings match, and how many are there and what do they add up to. The page
-- loads only one screenful of rows, so it can't add them up itself.
--
-- Both functions run as the caller, so row-level security decides what they can
-- find, exactly as for a plain select. A filter left out (null) matches all.
--
-- Safe to run more than once, and safe for the app version before it.
-- ============================================================

create or replace function public.find_spendings(
  search text default null,
  first_day date default null,
  last_day date default null,
  category_keys text[] default null,
  member uuid default null,
  former_members boolean default false,
  min_amount numeric default null,
  max_amount numeric default null
)
returns setof public.spendings
language sql
stable
security invoker
set search_path = ''
as $$
  select s.*
  from public.spendings s
  -- strpos, not like: a % or _ that someone types is only a character.
  where (search is null or strpos(lower(s.description), lower(search)) > 0)
    and (first_day is null or s.spent_on >= first_day)
    and (last_day is null or s.spent_on <= last_day)
    and (category_keys is null or s.category = any (category_keys))
    and (member is null or s.user_id = member)
    -- Someone who left the household has no profile the caller can see.
    and (not former_members or not exists (select 1 from public.profiles p where p.id = s.user_id))
    and (min_amount is null or s.amount >= min_amount)
    and (max_amount is null or s.amount <= max_amount)
$$;

create or replace function public.sum_spendings(
  search text default null,
  first_day date default null,
  last_day date default null,
  category_keys text[] default null,
  member uuid default null,
  former_members boolean default false,
  min_amount numeric default null,
  max_amount numeric default null
)
returns table (count bigint, total numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*), coalesce(sum(s.amount), 0)
  from public.find_spendings(
    search, first_day, last_day, category_keys, member, former_members, min_amount, max_amount
  ) s
$$;

revoke execute on function
  public.find_spendings(text, date, date, text[], uuid, boolean, numeric, numeric),
  public.sum_spendings(text, date, date, text[], uuid, boolean, numeric, numeric)
from public, anon, authenticated;
grant execute on function
  public.find_spendings(text, date, date, text[], uuid, boolean, numeric, numeric),
  public.sum_spendings(text, date, date, text[], uuid, boolean, numeric, numeric)
to authenticated;
