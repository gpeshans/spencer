import 'server-only';

import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

import { compare, type Comparison, monthBefore, yearBefore } from '@/lib/comparison';
import { monthRange, todayISO, yearRange } from '@/lib/format';
import { memberName } from '@/lib/members';
import { filterArgs, SPENDINGS_PER_PAGE, type SpendingsSort, type SpendingsView } from '@/lib/spendings-view';
import { createClient } from '@/lib/supabase/server';
import { sum, totalsByBucket, totalsByUser } from '@/lib/totals';
import { categoryYears, type CategoryYear, monthOf } from '@/lib/year-view';
import type { Database, Income, Spending } from '@/types/database';
import type { AuthoredSpending, BucketTotal, HouseholdSettings, MemberTotal } from '@/types/models';

type DB = SupabaseClient<Database>;

// --- helpers -------------------------------------------------------------

async function authorNames(supabase: DB): Promise<Map<string, string>> {
  const { data } = await supabase.from('profiles').select('id, display_name, email');
  return new Map((data ?? []).map((profile) => [profile.id, memberName(profile)]));
}

function attachAuthors(
  rows: Spending[] | null,
  authors: Map<string, string>,
): AuthoredSpending[] {
  return (rows ?? []).map((r) => ({ ...r, authorName: authors.get(r.user_id) ?? 'Former member' }));
}

/** The most rows that the database's API answers with, whatever is asked. */
const ROWS_PER_ANSWER = 1000;

/**
 * Every row of a query, in as many requests as it takes: a total that leaves some
 * out would look like any other. The query needs an order that never changes.
 */
async function everyRow<T>(
  ask: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await ask(rows.length, rows.length + ROWS_PER_ANSWER - 1);
    // An error page, not a period that looks as if nothing was spent.
    if (error) throw new Error(`Loading failed: ${error.code} ${error.message}`);
    rows.push(...(data ?? []));
    if ((data ?? []).length < ROWS_PER_ANSWER) return rows;
  }
}

/** Sum of the latest income per category effective on/before the given month. */
function incomeTotalForMonth(rows: Income[], monthStartISO: string): number {
  const latest = new Map<string, number>();
  rows
    .filter((r) => r.effective_from <= monthStartISO)
    .sort((a, b) => a.effective_from.localeCompare(b.effective_from))
    .forEach((r) => latest.set(r.category, Number(r.amount)));
  let total = 0;
  latest.forEach((v) => (total += v));
  return total;
}

// --- loaders -------------------------------------------------------------

export async function getRecentSpendings(limit = 8): Promise<AuthoredSpending[]> {
  const supabase = await createClient();
  const [{ data }, authors] = await Promise.all([
    supabase
      .from('spendings')
      .select('*')
      .order('spent_on', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit),
    authorNames(supabase),
  ]);
  return attachAuthors(data, authors);
}

const ORDER: Record<SpendingsSort, { column: 'spent_on' | 'amount'; ascending: boolean }> = {
  newest: { column: 'spent_on', ascending: false },
  oldest: { column: 'spent_on', ascending: true },
  highest: { column: 'amount', ascending: false },
  lowest: { column: 'amount', ascending: true },
};

export interface FoundSpendings {
  /** One page of them. */
  spendings: AuthoredSpending[];
  /** How many there are on all pages, and what they add up to. */
  count: number;
  total: number;
}

/** The spendings of a view, in its order (migration 0014). */
function spendingsOf(supabase: DB, view: SpendingsView) {
  const { column, ascending } = ORDER[view.sort];
  return (
    supabase
      .rpc('find_spendings', filterArgs(view))
      .order(column, { ascending })
      // Among equals the latest first, and always the same way, or a row could be on two pages.
      .order('spent_on', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id')
  );
}

/** One page of a view, and what all of it adds up to. */
export async function findSpendings(view: SpendingsView): Promise<FoundSpendings> {
  const supabase = await createClient();
  const start = (view.page - 1) * SPENDINGS_PER_PAGE;
  const [rows, sums, authors] = await Promise.all([
    spendingsOf(supabase, view).range(start, start + SPENDINGS_PER_PAGE - 1),
    supabase.rpc('sum_spendings', filterArgs(view)).single(),
    authorNames(supabase),
  ]);
  const error = rows.error ?? sums.error;
  // Better an error page than a total that isn't true.
  if (error) throw new Error(`Finding spendings failed: ${error.code} ${error.message}`);
  return { spendings: attachAuthors(rows.data, authors), count: sums.data!.count, total: sums.data!.total };
}

/** Everything in a view, on all of its pages. */
export async function everySpending(view: SpendingsView): Promise<Spending[]> {
  const supabase = await createClient();
  return everyRow((from, to) => spendingsOf(supabase, view).range(from, to));
}

/** The days and amounts of a period, or nothing for none. */
async function amountsOf(supabase: DB, period: { start: string; end: string } | null) {
  if (!period) return [];
  return everyRow((from, to) =>
    supabase.from('spendings').select('spent_on, amount').gte('spent_on', period.start).lte('spent_on', period.end).order('id').range(from, to),
  );
}

/** Every income that counts by a day. */
async function incomeUntil(supabase: DB, day: string) {
  return everyRow((from, to) => supabase.from('income').select('*').lte('effective_from', day).order('id').range(from, to));
}

/** Every income ever set, the first one first. */
export async function everyIncome(): Promise<Income[]> {
  const supabase = await createClient();
  return everyRow((from, to) => supabase.from('income').select('*').order('effective_from').order('category').range(from, to));
}

/** Whether anyone who has left the household recorded something. */
export async function hasFormerMembers(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('find_spendings', { former_members: true }).select('id').limit(1);
  return (data ?? []).length > 0;
}

export type MonthData = {
  /** The latest first. */
  spendings: AuthoredSpending[];
  spentTotal: number;
  incomeTotal: number;
  /** Next to the month before. */
  comparison: Comparison | null;
};

export async function getMonthData(month: Date, household: HouseholdSettings): Promise<MonthData> {
  const supabase = await createClient();
  const { start, end } = monthRange(month);
  const today = todayISO(household.timeZone);
  const before = monthBefore(month, today, household.locale);
  const [rows, income, rowsBefore, authors] = await Promise.all([
    everyRow((from, to) =>
      supabase
        .from('spendings')
        .select('*')
        .gte('spent_on', start)
        .lte('spent_on', end)
        .order('spent_on', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to),
    ),
    incomeUntil(supabase, start),
    amountsOf(supabase, before),
    authorNames(supabase),
  ]);

  const spendings = attachAuthors(rows, authors);
  return {
    spendings,
    spentTotal: sum(spendings),
    incomeTotal: incomeTotalForMonth(income, start),
    comparison: compare(spendings, rowsBefore, before, today),
  };
}

export type YearData = {
  /**
   * January first. `income` is 0 for the months to come, so that a year that isn't
   * over compares what came in so far with what went out. `byMember` maps a
   * member's id to what they spent in the month.
   */
  byMonth: { month: number; spent: number; income: number; byMember: Record<string, number> }[];
  /** The biggest first. */
  categories: CategoryYear[];
  byBucket: BucketTotal[];
  byMember: MemberTotal[];
  spentTotal: number;
  incomeTotal: number;
  /** Next to the year before. */
  comparison: Comparison | null;
};

export async function getYearData(year: Date, household: HouseholdSettings): Promise<YearData> {
  const supabase = await createClient();
  const { start, end } = yearRange(year);
  const today = todayISO(household.timeZone);
  const before = yearBefore(year, today, household.locale);
  const [spendings, income, rowsBefore] = await Promise.all([
    everyRow((from, to) =>
      supabase
        .from('spendings')
        .select('user_id, category, amount, spent_on, bucket')
        .gte('spent_on', start)
        .lte('spent_on', end)
        .order('id')
        .range(from, to),
    ),
    incomeUntil(supabase, end),
    amountsOf(supabase, before),
  ]);

  const byMonth = Array.from({ length: 12 }, (_, month) => {
    const rows = spendings.filter(({ spent_on }) => monthOf(spent_on) === month);
    const firstDay = `${start.slice(0, 5)}${String(month + 1).padStart(2, '0')}-01`;
    return {
      month,
      spent: sum(rows),
      income: firstDay <= today ? incomeTotalForMonth(income, firstDay) : 0,
      byMember: Object.fromEntries(totalsByUser(rows).map(({ userId, total }) => [userId, total])),
    };
  });

  return {
    byMonth,
    categories: categoryYears(spendings),
    byBucket: totalsByBucket(spendings),
    byMember: totalsByUser(spendings),
    spentTotal: sum(spendings),
    incomeTotal: byMonth.reduce((total, { income }) => total + income, 0),
    comparison: compare(spendings, rowsBefore, before, today),
  };
}

/** Latest income amount per category as of today (for the income editor). */
export async function getCurrentIncome(timeZone: string): Promise<Record<string, number>> {
  const supabase = await createClient();
  const today = todayISO(timeZone);
  // An error page when it fails: saving an editor that came up empty would set the income to nothing.
  const rows = await everyRow((start, end) =>
    supabase.from('income').select('*').lte('effective_from', today).order('effective_from').order('category').range(start, end),
  );
  return Object.fromEntries(rows.map(({ category, amount }) => [category, Number(amount)]));
}

/** What comes in each month at present, from every category together. */
export async function getMonthlyIncome(timeZone: string): Promise<number> {
  return Object.values(await getCurrentIncome(timeZone)).reduce((total, amount) => total + amount, 0);
}
