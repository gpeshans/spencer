import { addMonths, addYears, isValid } from 'date-fns';

import { formatDay, formatMoney, formatMonthTitle, monthRange, toDate, yearRange } from '@/lib/format';
import type { SpendingFilterArgs } from '@/types/database';
import type { HouseholdSettings } from '@/types/models';

/**
 * What the Spendings page shows. All of it is in the page's address, so a view
 * can be bookmarked, opened in another tab and linked to from other pages.
 */
export interface SpendingsView {
  /** Part of a note. */
  search: string;
  /** The days to look between, 'yyyy-MM-dd'. Either can be the later one. */
  from: string | null;
  to: string | null;
  /** Category keys. None means all of them. */
  categories: string[];
  /** A member's id, or FORMER. Null means everyone. */
  person: string | null;
  /** The amounts to look between. Either can be the higher one. */
  min: number | null;
  max: number | null;
  sort: SpendingsSort;
  page: number;
}

export const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'highest', label: 'Highest amount' },
  { value: 'lowest', label: 'Lowest amount' },
] as const;

export type SpendingsSort = (typeof SORTS)[number]['value'];

/** As the person: everyone who has left the household. */
export const FORMER = 'former';

/** Someone to filter by. */
export interface Person {
  id: string;
  name: string;
}

/** The household's members, and those who left if they recorded something. */
export function peopleToFilterBy(members: Person[], someoneLeft: boolean): Person[] {
  return someoneLeft ? [...members, { id: FORMER, name: 'Former members' }] : members;
}

export const SPENDINGS_PER_PAGE = 50;

const EVERYTHING: SpendingsView = {
  search: '',
  from: null,
  to: null,
  categories: [],
  person: null,
  min: null,
  max: null,
  sort: 'newest',
  page: 1,
};

/** What takes every filter away, and leaves the order alone. */
export const NO_FILTERS = { search: '', from: null, to: null, categories: [], person: null, min: null, max: null } satisfies Partial<SpendingsView>;

export function hasFilters({ search, from, to, categories, person, min, max }: SpendingsView): boolean {
  return Boolean(search || from || to || categories.length || person || min || max);
}

// ── The address ──────────────────────────────────────────────────────────────

/** A real day, or null. A date field also reports years that are still being typed, such as 0202. */
export function readDay(value: string): string | null {
  return /^[12]\d{3}-\d\d-\d\d$/.test(value) && isValid(toDate(value)) ? value : null;
}

function readPositive(value: string): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** The view that an address asks for. Whatever makes no sense in it is ignored. */
export function readView(
  params: Record<string, string | string[] | undefined>,
  known: { categories: string[]; members: string[] },
): SpendingsView {
  const all = (name: string) => [params[name] ?? []].flat();
  const first = (name: string) => all(name)[0] ?? '';
  const page = readPositive(first('page')) ?? 1;
  return {
    // Postgres has no text with a NUL in it.
    search: first('q').replaceAll('\0', '').trim().slice(0, 200),
    from: readDay(first('from')),
    to: readDay(first('to')),
    categories: known.categories.filter((key) => all('category').includes(key)),
    person: [...known.members, FORMER].find((id) => id === first('person')) ?? null,
    min: readPositive(first('min')),
    max: readPositive(first('max')),
    sort: SORTS.find(({ value }) => value === first('sort'))?.value ?? 'newest',
    page: Number.isInteger(page) && page < 1_000_000 ? page : 1,
  };
}

/** The address of a view. Whatever is as usual stays out of it. */
export function viewHref(view: Partial<SpendingsView>, path = '/spendings'): string {
  const { search, from, to, categories, person, min, max, sort, page } = { ...EVERYTHING, ...view };
  const params = new URLSearchParams();
  if (search) params.set('q', search);
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  categories.forEach((key) => params.append('category', key));
  if (person) params.set('person', person);
  if (min) params.set('min', String(min));
  if (max) params.set('max', String(max));
  if (sort !== EVERYTHING.sort) params.set('sort', sort);
  if (page !== EVERYTHING.page) params.set('page', String(page));
  return params.size > 0 ? `${path}?${params}` : path;
}

/** The view after a change. Other spendings, or another order, start on the first page again. */
export function changeView(view: SpendingsView, change: Partial<SpendingsView>): SpendingsView {
  const next = { ...view, ...change };
  const isSameList = viewHref({ ...next, page: 1 }) === viewHref({ ...view, page: 1 });
  return isSameList ? next : { ...next, page: 1 };
}

// ── The database ─────────────────────────────────────────────────────────────

/** Both ends of a range, the lower one first. */
function inOrder<T extends string | number>(a: T | null, b: T | null): [T | null, T | null] {
  return a !== null && b !== null && a > b ? [b, a] : [a, b];
}

/** The filters of a view, as public.find_spendings() and public.sum_spendings() take them. */
export function filterArgs({ search, from, to, categories, person, min, max }: SpendingsView): SpendingFilterArgs {
  const [firstDay, lastDay] = inOrder(from, to);
  const [lowest, highest] = inOrder(min, max);
  return {
    ...(search && { search }),
    ...(firstDay && { first_day: firstDay }),
    ...(lastDay && { last_day: lastDay }),
    ...(categories.length > 0 && { category_keys: categories }),
    ...(person === FORMER ? { former_members: true } : person && { member: person }),
    ...(lowest && { min_amount: lowest }),
    ...(highest && { max_amount: highest }),
  };
}

// ── In words ─────────────────────────────────────────────────────────────────

/** The ranges worth one click, on this day. */
export function datePresets(today: string): { label: string; from: string | null; to: string | null }[] {
  const now = toDate(today);
  const range = ({ start, end }: { start: string; end: string }) => ({ from: start, to: end });
  return [
    { label: 'All dates', from: null, to: null },
    { label: 'This month', ...range(monthRange(now)) },
    { label: 'Last month', ...range(monthRange(addMonths(now, -1))) },
    { label: 'This year', ...range(yearRange(now)) },
    { label: 'Last year', ...range(yearRange(addYears(now, -1))) },
  ];
}

/** "December 2026", "2026", "3 Dec 2026 – 14 Dec 2026", "Since 3 Dec 2026", … */
export function datesLabel({ from, to }: Pick<SpendingsView, 'from' | 'to'>, locale: string): string {
  const [first, last] = inOrder(from, to);
  if (first && last) {
    const start = toDate(first);
    const isWhole = (range: { start: string; end: string }) => range.start === first && range.end === last;
    if (isWhole(monthRange(start))) return formatMonthTitle(start, locale);
    if (isWhole(yearRange(start))) return first.slice(0, 4);
    return first === last ? formatDay(first, locale) : `${formatDay(first, locale)} – ${formatDay(last, locale)}`;
  }
  if (first) return `Since ${formatDay(first, locale)}`;
  if (last) return `Until ${formatDay(last, locale)}`;
  return 'All dates';
}

/** "€10.00 – €50.00", "€10.00 or more", "Up to €50.00", … */
export function amountsLabel(
  { min, max }: Pick<SpendingsView, 'min' | 'max'>,
  household: Pick<HouseholdSettings, 'currency' | 'locale'>,
): string {
  const [lowest, highest] = inOrder(min, max);
  if (lowest && highest) {
    return lowest === highest ? formatMoney(lowest, household) : `${formatMoney(lowest, household)} – ${formatMoney(highest, household)}`;
  }
  if (lowest) return `${formatMoney(lowest, household)} or more`;
  if (highest) return `Up to ${formatMoney(highest, household)}`;
  return 'Any amount';
}
