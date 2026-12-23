import { addMonths } from 'date-fns';

import { formatDayOfMonth, formatMoney, formatMonthName, isoDate, monthRange } from '@/lib/format';
import type { HouseholdSettings } from '@/types/models';

/** The days to compare with, and how to name them after "than". */
export interface Before {
  start: string;
  end: string;
  than: string;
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
  // Not always a real day: there is no 31 November. It is past the end of the month then.
  const sameDay = `${start.slice(0, 8)}${today.slice(8)}`;
  return key === current && sameDay < end
    ? { start, end: sameDay, than: `by ${formatDayOfMonth(sameDay, locale)}` }
    : { start, end, than: `in ${formatMonthName(start, locale)}` };
}

/** "€120.40 less spent than by 23 November". Null where one of the two has nothing, which says little about the other. */
export function comparisonLabel(
  { spent, before, than }: { spent: number; before: number; than: string },
  household: Pick<HouseholdSettings, 'currency' | 'locale'>,
): string | null {
  if (spent <= 0 || before <= 0) return null;
  const difference = Math.round((spent - before) * 100) / 100;
  if (difference === 0) return `As much spent as ${than}`;
  return `${formatMoney(Math.abs(difference), household)} ${difference > 0 ? 'more' : 'less'} spent than ${than}`;
}
