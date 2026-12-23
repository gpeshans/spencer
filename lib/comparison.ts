import { addMonths, subYears } from 'date-fns';

import { formatDay, formatDayOfMonth, formatMoney, formatMonthName, isoDate, monthRange, toDate, yearRange } from '@/lib/format';
import { sum } from '@/lib/totals';
import type { HouseholdSettings } from '@/types/models';

/** The days to compare with, and how to name them after "than". */
export interface Before {
  start: string;
  end: string;
  than: string;
  /** Someone who recorded everything has something by this day. */
  startsBy: string;
}

/**
 * What a month can fairly be compared with: all of the month before it or, while
 * it isn't over, that one up to the same day. Null for a month yet to come.
 */
export function monthBefore(month: Date, today: string, locale: string): Before | null {
  const key = isoDate(month).slice(0, 7);
  const current = today.slice(0, 7);
  if (key > current) return null;
  const { start, end } = monthRange(addMonths(month, -1));
  const startsBy = `${start.slice(0, 8)}07`;
  // Not always a real day: there is no 31 November. It is past the end of the month then.
  const sameDay = `${start.slice(0, 8)}${today.slice(8)}`;
  return key === current && sameDay < end
    ? { start, end: sameDay, than: `by ${formatDayOfMonth(sameDay, locale)}`, startsBy }
    : { start, end, than: `in ${formatMonthName(start, locale)}`, startsBy };
}

/** The same for a year. */
export function yearBefore(year: Date, today: string, locale: string): Before | null {
  const key = isoDate(year).slice(0, 4);
  const current = today.slice(0, 4);
  if (key > current) return null;
  const { start, end } = yearRange(subYears(year, 1));
  const startsBy = `${start.slice(0, 4)}-01-31`;
  // On 29 February, the 28th of the year before.
  const sameDay = isoDate(subYears(toDate(today), 1));
  return key === current && sameDay < end
    ? { start, end: sameDay, than: `by ${formatDay(sameDay, locale)}`, startsBy }
    : { start, end, than: `in ${start.slice(0, 4)}`, startsBy };
}

/** What a period came to so far, and the one before it. */
export interface Comparison {
  spent: number;
  before: number;
  than: string;
}

type Row = { spent_on: string; amount: number };

/**
 * Compares what is recorded up to today with the period before. Null if that one
 * has nothing at its start: the household only began on the way, and what it spent
 * until then is missing.
 */
export function compare(rows: Row[], rowsBefore: Row[], before: Before | null, today: string): Comparison | null {
  if (!before || !rowsBefore.some(({ spent_on }) => spent_on <= before.startsBy)) return null;
  return { spent: sum(rows.filter(({ spent_on }) => spent_on <= today)), before: sum(rowsBefore), than: before.than };
}

/** "€120.40 less spent than by 23 November". Null where one of the two has nothing, which says little about the other. */
export function comparisonLabel(
  { spent, before, than }: Comparison,
  household: Pick<HouseholdSettings, 'currency' | 'locale'>,
): string | null {
  if (spent <= 0 || before <= 0) return null;
  const difference = Math.round((spent - before) * 1000) / 1000;
  if (difference === 0) return `As much spent as ${than}`;
  return `${formatMoney(Math.abs(difference), household)} ${difference > 0 ? 'more' : 'less'} spent than ${than}`;
}
