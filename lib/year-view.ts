import { totalsByCategory } from '@/lib/totals';

/** A category over a year. */
export interface CategoryYear {
  category: string;
  total: number;
  /** What was spent in each month, January first. */
  months: number[];
}

const MONTHS = Array.from({ length: 12 }, (_, month) => month);

/** The month of a day, January being 0. */
export const monthOf = (day: string): number => Number(day.slice(5, 7)) - 1;

/** Each category's spendings by month, the biggest category first. */
export function categoryYears(rows: { category: string; amount: number; spent_on: string }[]): CategoryYear[] {
  const months = new Map<string, number[]>();
  for (const { category, amount, spent_on } of rows) {
    const ofCategory = months.get(category) ?? MONTHS.map(() => 0);
    ofCategory[monthOf(spent_on)] += Number(amount);
    months.set(category, ofCategory);
  }
  return totalsByCategory(rows).map(({ category, total }) => ({ category, total, months: months.get(category)! }));
}

/** The months worth a column: from the first with a spending to the last, or to the current one. */
export function monthsToShow(categories: Pick<CategoryYear, 'months'>[], currentMonth: number | null): number[] {
  const used = MONTHS.filter((month) => categories.some(({ months }) => months[month] !== 0));
  const first = used[0] ?? 0;
  const last = Math.max(used.at(-1) ?? 0, currentMonth ?? 0);
  return MONTHS.slice(first, last + 1);
}

/** The average of the months that are over. While none is, there is nothing to go by. */
export function averageMonth(months: number[], shown: number[], currentMonth: number | null): number | null {
  const over = shown.filter((month) => currentMonth === null || month < currentMonth);
  return over.length === 0 ? null : over.reduce((total, month) => total + months[month], 0) / over.length;
}

/** How far an amount is above the average: 0 for up to a tenth more, 1 for twice as much and beyond. */
export function aboveAverage(amount: number, average: number | null): number {
  if (!average || amount <= average * 1.1) return 0;
  return Math.min(amount / average - 1, 1);
}

/** What a table of amounts counts in, so that they stay short enough to compare. */
export interface Unit {
  size: number;
  /** "thousands", or null for single ones. */
  name: string | null;
  decimals: number;
}

/** The unit for a table whose largest month comes to this much. */
export function unitFor(largest: number): Unit {
  if (largest < 100_000) return { size: 1, name: null, decimals: 0 };
  const unit = largest < 100_000_000 ? { size: 1_000, name: 'thousands' } : { size: 1_000_000, name: 'millions' };
  return { ...unit, decimals: largest / unit.size < 1_000 ? 1 : 0 };
}
