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

type MoneyFormat = Pick<HouseholdSettings, 'currency' | 'locale'>;

/** An amount in the household's currency, e.g. "1.234,50 €". */
export function formatMoney(
  amount: number | string | null | undefined,
  { currency, locale }: MoneyFormat,
): string {
  const n = typeof amount === 'string' ? Number(amount) : amount ?? 0;
  const safe = Number.isFinite(n) ? (n as number) : 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(safe);
}

/** A number rounded to so many decimals, for a table that names its currency once: "1.235". */
export function formatRounded(value: number, decimals: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    // Not "-0" for a little below nothing.
    signDisplay: 'negative',
  }).format(value);
}

/** How formatMoney() writes the currency itself, for beside an input: "€", "£", "MKD". */
export function currencySymbol({ currency, locale }: MoneyFormat): string {
  const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(0);
  return parts.find((p) => p.type === 'currency')?.value ?? currency;
}

/** The decimal separator of a locale ("," for de-DE, "." for en-GB). */
function decimalSeparator(locale: string): string {
  const parts = new Intl.NumberFormat(locale).formatToParts(1.1);
  return parts.find((p) => p.type === 'decimal')?.value ?? '.';
}

/**
 * Parse a user-typed amount using the household locale's convention, so a value the
 * UI displays round-trips. de-DE ("." groups, "," decimals): "3.500" -> 3500,
 * "3.500,50" -> 3500.5, "12,50" -> 12.5. en ("," groups, "." decimals):
 * "3,500.50" -> 3500.5. Returns NaN when empty/invalid.
 */
export function parseAmount(raw: string, locale: string): number {
  let s = raw.trim().replace(/[^\d.,]/g, '');
  if (decimalSeparator(locale) === ',') {
    s = s.replace(/\./g, '').replace(',', '.'); // "." groups, "," is the decimal
  } else {
    s = s.replace(/,/g, ''); // "," groups, "." is the decimal
  }
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * A stored amount rendered for an editable input: locale decimals, no currency
 * symbol and no grouping separators, so it round-trips through parseAmount()
 * and stays easy to retype. 42.5 -> "42,50" (de-DE).
 */
export function formatAmountInput(amount: number | string, locale: string): string {
  const n = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(n)) return '';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(n);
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
