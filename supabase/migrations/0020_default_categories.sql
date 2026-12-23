-- ============================================================
-- 0020: the categories a new household starts with
--
-- Everyday categories come first, as people type their spendings in by hand.
-- New are Personal care, Gifts & charity, Home & garden, Insurance and Loans,
-- and the income Benefits. Dining is now called Eating out; its key stays the
-- same. Emergency is gone: money put aside goes in Savings, and what an
-- emergency costs goes where it belongs, such as Home & garden.
--
-- Households that people are in, or that have anything recorded, keep theirs.
--
-- Safe to run more than once. The app version before this one shows a plain
-- circle for the two new icons (sofa and hand-heart), so deploy the new one first.
-- ============================================================

-- ------------------------------------------------------------
-- 1. What a new household starts with
-- ------------------------------------------------------------
-- The budget is the one in 0019. lib/categories.ts has the same categories.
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
    ('expense', 'groceries',     'Groceries',       'shopping-cart',   '#2f9e44', 'needs',        10),
    ('expense', 'dining',        'Eating out',      'utensils',        '#e8590c', 'wants',        20),
    ('expense', 'transport',     'Transport',       'car',             '#1c7ed6', 'needs',        30),
    ('expense', 'shopping',      'Shopping',        'shopping-bag',    '#e64980', 'wants',        40),
    ('expense', 'kids',          'Kids',            'baby',            '#9c6644', 'needs',        50),
    ('expense', 'health',        'Health',          'heart-pulse',     '#e03131', 'needs',        60),
    ('expense', 'personal-care', 'Personal care',   'scissors',        '#a9608f', 'needs',        70),
    ('expense', 'entertainment', 'Entertainment',   'clapperboard',    '#ae3ec9', 'wants',        80),
    ('expense', 'gifts-charity', 'Gifts & charity', 'gift',            '#9775fa', 'wants',        90),
    ('expense', 'travel',        'Travel',          'plane',           '#15aabf', 'wants',       100),
    ('expense', 'home-garden',   'Home & garden',   'sofa',            '#7a7a1a', 'needs',       110),
    ('expense', 'housing',       'Housing',         'house',           '#6741d9', 'needs',       120),
    ('expense', 'utilities',     'Utilities',       'zap',             '#f59f00', 'needs',       130),
    ('expense', 'insurance',     'Insurance',       'shield-check',    '#5b7083', 'needs',       140),
    ('expense', 'loans',         'Loans',           'hand-coins',      '#b08900', 'needs',       150),
    ('expense', 'savings',       'Savings',         'piggy-bank',      '#099268', 'savings',     160),
    ('expense', 'investments',   'Investments',     'trending-up',     '#3b5bdb', 'investments', 170),
    ('expense', 'other',         'Other',           'more-horizontal', '#868e96', 'wants',       180),
    ('income',  'salary',        'Salary',          'wallet',          '#2f9e44', null,           10),
    ('income',  'bonus',         'Bonus',           'gift',            '#ae3ec9', null,           20),
    ('income',  'benefits',      'Benefits',        'hand-heart',      '#e64980', null,           30),
    ('income',  'rental',        'Rental',          'building-2',      '#1c7ed6', null,           40),
    ('income',  'investments',   'Investments',     'trending-up',     '#f59f00', null,           50),
    ('income',  'other',         'Other',           'coins',           '#868e96', null,           60)
  ) as s(kind, key, label, icon_name, color, bucket, sort)
  on conflict (group_id, kind, key) do nothing;
$$;
revoke execute on function private.seed_household(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------
-- 2. Households that nobody has used yet
-- ------------------------------------------------------------
-- The first household of a new database, or one that an admin has made for
-- people who haven't signed in: nobody has chosen these categories.
do $$
declare
  household uuid;
begin
  for household in
    select g.id
    from public.groups g
    where not exists (select 1 from public.profiles p where p.group_id = g.id)
      and not exists (select 1 from public.spendings s where s.group_id = g.id)
      and not exists (select 1 from public.income i where i.group_id = g.id)
  loop
    delete from public.categories c where c.group_id = household;
    perform private.seed_household(household);
  end loop;
end;
$$;
