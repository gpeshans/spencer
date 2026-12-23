import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Spending, SpendingFilterArgs } from '@/types/database';

/** As many rows as Supabase gives out at once. */
const AT_ONCE = 1000;

/** Whether an error says that the database has no such function, so that migration 0014 isn't in it yet. */
export function isWithoutFunctions(error: { code: string } | null): boolean {
  return error?.code === 'PGRST202';
}

/**
 * What public.find_spendings() and public.sum_spendings() answer, for a database
 * that doesn't have them yet, so that the app can be updated before it. Slower,
 * because all the amounts have to come here to be added up. Can go once
 * migration 0014 is in every database.
 */
export async function findWithoutFunctions(
  supabase: SupabaseClient<Database>,
  filters: SpendingFilterArgs,
  { column, ascending, start, end, members }: { column: 'spent_on' | 'amount'; ascending: boolean; start: number; end: number; members: string[] },
): Promise<{ rows: Spending[]; count: number; total: number }> {
  const conditions = filterConditions(filters, members);

  const page = await conditions
    .reduce((query, condition) => query.filter(...condition), supabase.from('spendings').select('*'))
    .order(column, { ascending })
    .order('spent_on', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id')
    .range(start, end);
  if (page.error) throw new Error(`Finding spendings failed: ${page.error.code} ${page.error.message}`);

  let cents = 0;
  let count = 0;
  for (let read = AT_ONCE; read === AT_ONCE; count += read) {
    const { data, error } = await conditions
      .reduce((query, condition) => query.filter(...condition), supabase.from('spendings').select('amount'))
      .order('id')
      .range(count, count + AT_ONCE - 1);
    if (error) throw new Error(`Adding up spendings failed: ${error.code} ${error.message}`);
    read = data.length;
    cents = data.reduce((sum, { amount }) => sum + Math.round(Number(amount) * 100), cents);
  }
  return { rows: page.data, count, total: cents / 100 };
}

type Condition = [column: string, operator: string, value: string | number];

/** The filters as conditions on the table, in PostgREST's operators. */
export function filterConditions(filters: SpendingFilterArgs, members: string[]): Condition[] {
  const { search, first_day, last_day, category_keys, member, former_members, min_amount, max_amount } = filters;
  const list = (values: string[]) => `(${values.map((value) => `"${value}"`).join(',')})`;
  const conditions: Condition[] = [];
  // A pattern with nothing special in it. With `ilike`, a % or * that someone types would match anything.
  if (search) conditions.push(['description', 'imatch', search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')]);
  if (first_day) conditions.push(['spent_on', 'gte', first_day]);
  if (last_day) conditions.push(['spent_on', 'lte', last_day]);
  if (category_keys) conditions.push(['category', 'in', list(category_keys)]);
  if (member) conditions.push(['user_id', 'eq', member]);
  if (former_members) conditions.push(['user_id', 'not.in', list(members)]);
  if (min_amount) conditions.push(['amount', 'gte', min_amount]);
  if (max_amount) conditions.push(['amount', 'lte', max_amount]);
  return conditions;
}
