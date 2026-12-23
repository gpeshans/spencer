-- ============================================================
-- 0019: the budget buckets are needs, wants, investments and savings
--
-- "Savings & Investments" is now called Investments, and "Emergency" is called
-- Savings. The stored names change along with what people see, so that "savings"
-- means the same in the database, the app and the reports.
--
-- The category Savings moves to the bucket of that name, past months included.
-- That leaves only investments in Investments. The goals keep their numbers:
-- Investments has the one of Savings & Investments, Savings the one of Emergency.
--
-- Safe to run more than once. The app version before this one doesn't know the
-- new names, so deploy the new one at the same time.
-- ============================================================

-- ------------------------------------------------------------
-- 1. The names, and the category Savings
-- ------------------------------------------------------------
do $$
begin
  -- Only once: afterwards, 'savings' is the other bucket.
  if exists (
    select from pg_catalog.pg_enum
    where enumtypid = 'public.bucket'::regtype and enumlabel = 'emergency'
  ) then
    alter type public.bucket rename value 'savings' to 'investments';
    alter type public.bucket rename value 'emergency' to 'savings';

    -- A household that keeps this category somewhere else has decided that itself.
    update public.categories
    set bucket = 'savings'
    where kind = 'expense' and key = 'savings' and bucket = 'investments';

    update public.spendings s
    set bucket = 'savings'
    from public.categories c
    where c.group_id = s.group_id and c.kind = 'expense' and c.key = s.category
      and s.category = 'savings' and s.bucket = 'investments' and c.bucket = 'savings';
  end if;
end;
$$;

-- ------------------------------------------------------------
-- 2. What a new household starts with
-- ------------------------------------------------------------
-- As in 0016, with the new names.
create or replace function private.seed_household(household uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.bucket_targets (group_id, bucket, target_pct)
  values
    (household, 'needs', 50),
    (household, 'wants', 30),
    (household, 'investments', 15),
    (household, 'savings', 5)
  on conflict (group_id, bucket) do nothing;

  insert into public.categories (group_id, kind, key, label, icon_name, color, bucket, sort)
  select household, s.kind, s.key, s.label, s.icon_name, s.color, s.bucket::public.bucket, s.sort
  from (values
    ('expense', 'groceries',     'Groceries',     'shopping-cart',    '#2f9e44', 'needs',        10),
    ('expense', 'dining',        'Dining',        'utensils-crossed', '#e8590c', 'wants',        20),
    ('expense', 'transport',     'Transport',     'car',              '#1c7ed6', 'needs',        30),
    ('expense', 'housing',       'Housing',       'house',            '#6741d9', 'needs',        40),
    ('expense', 'utilities',     'Utilities',     'zap',              '#f59f00', 'needs',        50),
    ('expense', 'health',        'Health',        'heart-pulse',      '#e03131', 'needs',        60),
    ('expense', 'shopping',      'Shopping',      'shopping-bag',     '#e64980', 'wants',        70),
    ('expense', 'entertainment', 'Entertainment', 'clapperboard',     '#ae3ec9', 'wants',        80),
    ('expense', 'kids',          'Kids',          'baby',             '#9c6644', 'needs',        90),
    ('expense', 'travel',        'Travel',        'plane',            '#15aabf', 'wants',       100),
    ('expense', 'savings',       'Savings',       'piggy-bank',       '#099268', 'savings',     110),
    ('expense', 'investments',   'Investments',   'trending-up',      '#3b5bdb', 'investments', 120),
    ('expense', 'emergency',     'Emergency',     'umbrella',         '#c2255c', 'savings',     130),
    ('expense', 'other',         'Other',         'more-horizontal',  '#868e96', 'wants',       140),
    ('income',  'salary',        'Salary',        'wallet',           '#2f9e44', null,           10),
    ('income',  'bonus',         'Bonus',         'gift',             '#ae3ec9', null,           20),
    ('income',  'rental',        'Rental',        'building-2',       '#1c7ed6', null,           30),
    ('income',  'investments',   'Investments',   'trending-up',      '#f59f00', null,           40),
    ('income',  'other',         'Other',         'coins',            '#868e96', null,           50)
  ) as s(kind, key, label, icon_name, color, bucket, sort)
  on conflict (group_id, kind, key) do nothing;
$$;
revoke execute on function private.seed_household(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------
-- 3. Reports name buckets the way people see them
-- ------------------------------------------------------------
-- Investments, not investments: like categories and members, which are named by
-- their labels. It also tells a report's buckets from those of a report written
-- before this, where "savings" was Savings & Investments.
create or replace view reporting.categories
with (security_invoker = true) as
select c.kind, c.key, c.label, initcap(c.bucket::text) as bucket, c.active, c.color, c.sort
from public.categories c;

comment on column reporting.categories.bucket is
  'Budget bucket of an expense category: Needs, Wants, Investments or Savings. NULL for income.';

-- As in 0015, except for the bucket.
create or replace view reporting.spendings
with (security_invoker = true) as
select
  s.id,
  s.spent_on,
  s.amount,
  s.category as category_key,
  coalesce(c.label, s.category) as category_label,
  initcap(s.bucket::text) as bucket,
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

comment on column reporting.spendings.bucket is
  'Budget bucket recorded with the expense: Needs, Wants, Investments or Savings.';

create or replace view reporting.bucket_targets
with (security_invoker = true) as
select initcap(t.bucket::text) as bucket, t.target_pct
from public.bucket_targets t;

comment on column reporting.bucket_targets.bucket is
  'Budget bucket: Needs, Wants, Investments or Savings.';
