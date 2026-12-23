import 'server-only';

import { addMonths, startOfMonth, startOfYear } from 'date-fns';
import type { SupabaseClient } from '@supabase/supabase-js';

import { findWithoutFunctions, isWithoutFunctions } from '@/lib/find-spendings-without-functions';
import { isoDate, monthRange, todayISO, yearRange } from '@/lib/format';
import { memberName } from '@/lib/members';
import { filterArgs, SPENDINGS_PER_PAGE, type SpendingsSort, type SpendingsView } from '@/lib/spendings-view';
import { createClient } from '@/lib/supabase/server';
import { totalsByCategory, totalsByUser } from '@/lib/totals';
import type { Database, Income, Spending } from '@/types/database';
import type { AuthoredSpending, BucketTotal, CategoryTotal, MemberTotal } from '@/types/models';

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

function totalsByBucket(rows: { bucket: string; amount: number }[]): BucketTotal[] {
  const m = new Map<string, number>();
  rows.forEach((r) => m.set(r.bucket, (m.get(r.bucket) ?? 0) + Number(r.amount)));
  return [...m.entries()].map(([bucket, total]) => ({ bucket, total }));
}

function sum(rows: { amount: number }[]): number {
  return rows.reduce((s, r) => s + Number(r.amount), 0);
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

/** The spendings of a view (migration 0014). */
export async function findSpendings(view: SpendingsView): Promise<FoundSpendings> {
  const supabase = await createClient();
  const filters = filterArgs(view);
  const { column, ascending } = ORDER[view.sort];
  const start = (view.page - 1) * SPENDINGS_PER_PAGE;
  const [rows, sums, authors] = await Promise.all([
    supabase
      .rpc('find_spendings', filters)
      .order(column, { ascending })
      // Among equals the latest first, and always the same way, or a row could be on two pages.
      .order('spent_on', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id')
      .range(start, start + SPENDINGS_PER_PAGE - 1),
    supabase.rpc('sum_spendings', filters).single(),
    authorNames(supabase),
  ]);
  const error = rows.error ?? sums.error;
  if (isWithoutFunctions(error)) {
    const found = await findWithoutFunctions(supabase, filters, {
      column,
      ascending,
      start,
      end: start + SPENDINGS_PER_PAGE - 1,
      members: [...authors.keys()],
    });
    return { spendings: attachAuthors(found.rows, authors), count: found.count, total: found.total };
  }
  // Better an error page than a total that isn't true.
  if (error) throw new Error(`Finding spendings failed: ${error.code} ${error.message}`);
  return { spendings: attachAuthors(rows.data, authors), count: sums.data!.count, total: sums.data!.total };
}

/** Whether anyone who has left the household recorded something. */
export async function hasFormerMembers(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('find_spendings', { former_members: true }).select('id').limit(1);
  return (data ?? []).length > 0;
}

export type MonthData = {
  spendings: AuthoredSpending[];
  byCategory: CategoryTotal[];
  byBucket: BucketTotal[];
  byMember: MemberTotal[];
  spentTotal: number;
  incomeTotal: number;
};

export async function getMonthData(month: Date): Promise<MonthData> {
  const supabase = await createClient();
  const { start, end } = monthRange(month);
  const [{ data: rows }, { data: incomeRows }, authors] = await Promise.all([
    supabase
      .from('spendings')
      .select('*')
      .gte('spent_on', start)
      .lte('spent_on', end)
      .order('spent_on', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.from('income').select('*').lte('effective_from', start),
    authorNames(supabase),
  ]);

  const spendings = attachAuthors(rows, authors);
  return {
    spendings,
    byCategory: totalsByCategory(spendings),
    byBucket: totalsByBucket(spendings),
    byMember: totalsByUser(spendings),
    spentTotal: sum(spendings),
    incomeTotal: incomeTotalForMonth(incomeRows ?? [], start),
  };
}

export type YearData = {
  /** `byMember` maps a member id to their spend in that month. */
  byMonth: { month: number; spent: number; income: number; byMember: Record<string, number> }[];
  byCategory: CategoryTotal[];
  byBucket: BucketTotal[];
  byMember: MemberTotal[];
  spentTotal: number;
  incomeTotal: number;
};

export async function getYearData(year: Date, timeZone: string): Promise<YearData> {
  const supabase = await createClient();
  const { start, end } = yearRange(year);
  const [{ data: rows }, { data: incomeRows }] = await Promise.all([
    supabase
      .from('spendings')
      .select('user_id, category, amount, spent_on, bucket')
      .gte('spent_on', start)
      .lte('spent_on', end),
    supabase.from('income').select('*').lte('effective_from', end),
  ]);

  const spendings = (rows ?? []) as {
    user_id: string;
    category: string;
    amount: number;
    spent_on: string;
    bucket: string;
  }[];
  const income = incomeRows ?? [];

  const todayStr = todayISO(timeZone);
  const nowYear = Number(todayStr.slice(0, 4));
  const nowMonth = Number(todayStr.slice(5, 7)) - 1;
  const yearNum = year.getFullYear();

  const byMonth = Array.from({ length: 12 }, (_, m) => {
    const monthStartISO = isoDate(startOfMonth(addMonths(startOfYear(year), m)));
    const rowsThisMonth = spendings.filter((s) => Number(s.spent_on.slice(5, 7)) === m + 1);
    const spent = sum(rowsThisMonth);
    // Only count income for months that have already occurred, so a partial
    // (current) year compares income-to-date against spend-to-date.
    const hasOccurred = yearNum < nowYear || (yearNum === nowYear && m <= nowMonth);
    const monthIncome = hasOccurred ? incomeTotalForMonth(income, monthStartISO) : 0;
    const byMember = Object.fromEntries(
      totalsByUser(rowsThisMonth).map((t) => [t.userId, t.total]),
    );
    return { month: m, spent, income: monthIncome, byMember };
  });

  return {
    byMonth,
    byCategory: totalsByCategory(spendings),
    byBucket: totalsByBucket(spendings),
    byMember: totalsByUser(spendings),
    spentTotal: sum(spendings),
    incomeTotal: byMonth.reduce((s, m) => s + m.income, 0),
  };
}

/** Latest income amount per category as of today (for the income editor). */
export async function getCurrentIncome(timeZone: string): Promise<Record<string, number>> {
  const supabase = await createClient();
  const today = todayISO(timeZone);
  const { data } = await supabase
    .from('income')
    .select('*')
    .lte('effective_from', today)
    .order('effective_from', { ascending: true });

  const map: Record<string, number> = {};
  (data ?? []).forEach((r) => {
    map[r.category] = Number(r.amount);
  });
  return map;
}
