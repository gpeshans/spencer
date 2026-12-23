-- ============================================================
-- 0016: what a new household's budget starts with
--
-- Every household started with the first one's budget: 20% needs, 10% wants,
-- 40% savings and 30% emergency. Now that anyone can start one, it's the widely
-- used half for needs, 30% for wants and the rest put aside. Households with
-- people in them keep theirs, and the categories stay the same.
--
-- Safe to run more than once, and safe for the app version before it.
-- ============================================================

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
    (household, 'savings', 15),
    (household, 'emergency', 5)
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

-- Nobody has been in these yet, so nobody has chosen their budget: the first
-- household of a new database, or one that an admin has just made.
update public.bucket_targets t
set target_pct = start.target_pct
from (values
  ('needs'::public.bucket,     50),
  ('wants'::public.bucket,     30),
  ('savings'::public.bucket,   15),
  ('emergency'::public.bucket, 5)
) as start(bucket, target_pct)
where start.bucket = t.bucket
  and not exists (select 1 from public.profiles p where p.group_id = t.group_id)
  and not exists (select 1 from public.spendings s where s.group_id = t.group_id);
