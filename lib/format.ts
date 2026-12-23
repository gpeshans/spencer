import {
  addMonths,
  addYears,
  endOfMonth,
  endOfYear,
  format,
  parseISO,
  startOfMonth,
  startOfYear,
} from 'date-fns';

import type { HouseholdSettings } from '@/types/models';

/** Today's date as 'yyyy-MM-dd' in the household's time zone (not the server's). */
export function todayISO(tz: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** First day of the current month as 'yyyy-MM-01' in the household's time zone. */
export function currentMonthStartISO(tz: string): string {
  return `${todayISO(tz).slice(0, 7)}-01`;
}

export type MoneyFormat = Pick<HouseholdSettings, 'currency' | 'locale'> & {
  /** Write the currency's code in place of its sign. */
  isCode?: boolean;
};

// Currencies people write without decimals, whether or not a hundredth of one still
// exists on paper, and the ones with a thousandth. Every other one has two.
const WITHOUT_DECIMALS = new Set(
  (
    'AFN ALL AMD BIF CLP COP DJF GNF GYD HUF IDR IQD IRR ISK JPY KHR KMF KPW KRW LAK LBP MGA MMK MNT PYG RWF SOS ' +
    'TWD TZS UGX UZS VND VUV XAF XOF XPF YER'
  ).split(' '),
);
const WITH_THREE_DECIMALS = new Set(['BHD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND']);

/** How many decimals amounts in a currency are written with. */
export function currencyDecimals(currency: string): 0 | 2 | 3 {
  return WITHOUT_DECIMALS.has(currency) ? 0 : WITH_THREE_DECIMALS.has(currency) ? 3 : 2;
}

// Too new for browsers to agree on a sign, so these go by their code.
const WITHOUT_SIGN = new Set(['XCG', 'ZWG']);

const formatters = new Map<string, Intl.NumberFormat>();

/** A formatter costs ten times as much to make as to use, and a list uses one in every row. */
function formatter(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale} ${JSON.stringify(options)}`;
  const made = formatters.get(key) ?? new Intl.NumberFormat(locale, options);
  formatters.set(key, made);
  return made;
}

function moneyFormatter({ currency, locale, isCode }: MoneyFormat, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const currencyDisplay = isCode || WITHOUT_SIGN.has(currency) ? 'code' : 'narrowSymbol';
  return formatter(locale, { style: 'currency', currency, currencyDisplay, ...options });
}

/**
 * An amount in the household's currency, e.g. "1.234,50 €".
 *
 * The server and each browser bring their own Intl. Where those differ, this
 * settles on one way, so that a page doesn't change once the browser takes over:
 * ’ between thousands, a space after a sign that ends in a letter, and the minus
 * in front of everything.
 */
export function formatMoney(amount: number | string | null | undefined, household: MoneyFormat): string {
  const decimals = currencyDecimals(household.currency);
  return writeMoney(amount, moneyFormatter(household, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }));
}

/** A round amount for the scale of a chart: "2.000 €", and "1,5 Mio. €" from a million up. */
export function formatMoneyShort(amount: number | string | null | undefined, household: MoneyFormat): string {
  const isLong = Math.abs(Number(amount)) >= 1_000_000;
  if (!isLong && !Number.isInteger(Number(amount))) return formatMoney(amount, household);
  return writeMoney(
    amount,
    moneyFormatter(household, {
      notation: isLong ? 'compact' : 'standard',
      minimumFractionDigits: 0,
      maximumFractionDigits: isLong ? 2 : 0,
    }),
  );
}

function writeMoney(amount: number | string | null | undefined, { format }: Intl.NumberFormat): string {
  const value = Number(amount ?? 0);
  const [text, nothing] = [Number.isFinite(value) ? Math.abs(value) : 0, 0].map((positive) =>
    format(positive)
      .replaceAll("'", '’')
      .replace(/(\p{L}\.?)(?=\p{Nd})/gu, '$1\u00a0'),
  );
  // Not "-0,00 €" for a little below nothing.
  return value < 0 && text !== nothing ? `-${text}` : text;
}

/** Lets a long amount wrap between the number and its currency, never inside the number. */
export function withBreak(amount: string): string {
  return amount.replace(/(\D)\u00a0|\u00a0(\D)/g, '$1 $2');
}

/** A number rounded to so many decimals, for a table that names its currency once: "1.235". */
export function formatRounded(value: number, decimals: number, locale: string): string {
  const { format } = formatter(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const text = format(value);
  // Not "-0" for a little below nothing.
  return text === format(-0) ? format(0) : text;
}

/** How formatMoney() writes the currency itself, for beside an input: "€", "£", "MKD". */
export function currencySymbol(household: MoneyFormat): string {
  const parts = moneyFormatter(household, {}).formatToParts(0);
  return parts.find((p) => p.type === 'currency')?.value ?? household.currency;
}

/** A Postgres `date` string ('yyyy-MM-dd') or a Date -> Date. */
export function toDate(d: string | Date): Date {
  return typeof d === 'string' ? parseISO(d) : d;
}

/** e.g. "Mon, 14 July", with the year if asked — used as the day group heading in lists. */
export function formatDayHeading(d: string | Date, locale: string, { withYear = false } = {}): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: withYear ? 'numeric' : undefined,
  }).format(toDate(d));
}

/** e.g. "14 Jul 2026" — where a list or a filter spans more than a month. */
export function formatDay(d: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(toDate(d));
}

/** e.g. "July 2026" — used as month titles. */
export function formatMonthTitle(d: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(d);
}

/** e.g. "July" */
export function formatMonthName(d: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long' }).format(toDate(d));
}

/** All twelve, January first: "January", "Jan" or "J". */
export function monthNames(locale: string, length: 'long' | 'short' | 'narrow'): string[] {
  const { format } = new Intl.DateTimeFormat(locale, { month: length });
  return Array.from({ length: 12 }, (_, month) => format(new Date(2026, month, 1)));
}

/** e.g. "14 July" */
export function formatDayOfMonth(d: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(toDate(d));
}

/** The day a timestamp falls on in the household's time zone, e.g. "14.07.2026". */
export function formatShortDate(
  timestamp: string,
  { locale, timeZone }: Pick<HouseholdSettings, 'locale' | 'timeZone'>,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parseISO(timestamp));
}

/** 'yyyy-MM-dd' — for query bounds and inserts. */
export const isoDate = (d: Date): string => format(d, 'yyyy-MM-dd');

/** Inclusive month bounds as ISO date strings. */
export function monthRange(d: Date): { start: string; end: string } {
  return { start: isoDate(startOfMonth(d)), end: isoDate(endOfMonth(d)) };
}

/** Inclusive year bounds as ISO date strings. */
export function yearRange(d: Date): { start: string; end: string } {
  return { start: isoDate(startOfYear(d)), end: isoDate(endOfYear(d)) };
}

export { addMonths, addYears, startOfMonth, startOfYear };

/**
 * Up to two uppercase initials for an avatar. Prefers a display name
 * ("Ada Lovelace" → "AL") and falls back to the email's local part
 * ("ada.lovelace@example.com" → "AL"); returns "?" when nothing is available.
 */
export function initialsFrom(name?: string | null, email?: string | null): string {
  const source = (name?.trim() || email?.split('@')[0] || '').trim();
  if (!source) return '?';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const picked =
    parts.length >= 2 ? parts[0][0] + parts[parts.length - 1][0] : source.slice(0, 2);
  return picked.toUpperCase();
}
