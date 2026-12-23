import { currencyDecimals, type MoneyFormat } from '@/lib/format';

// Amounts as people type them, and the way back for editing.

/**
 * The number in a typed or pasted amount, whichever way its separators are
 * written: "1.234,50", "1,234.50" and "1234.5" are the same. "1.234" is a whole
 * number where the dot groups thousands. NaN for anything that isn't an amount
 * or could be two, such as "1.234" where the dot starts the decimals: better to
 * ask than to store a thousand times too much.
 */
export function parseAmount(raw: string, household: MoneyFormat): number {
  const text = westernDigits(raw.normalize('NFKC'))
    .replace(/[\p{L}\p{M}]+\.?|\p{Sc}/gu, '¤') // The currency, "€", "kr." or "Rs.",
    .replace(/^[¤\s]+|[¤\s]+$/g, '') // may stand before or after.
    .replaceAll('،', ',')
    .replace(/[\s'’‘٬]/g, '_'); // These only ever group digits.

  const mark = decimalMark(text, household);
  if (mark === null) return NaN;
  const [whole, decimals] = mark === -1 ? [text, ''] : [text.slice(0, mark), text.slice(mark + 1)];
  const isNumber = whole === '' ? decimals !== '' : /^\d+$/.test(whole) || GROUPED.test(whole);
  if (!isNumber || !/^\d*$/.test(decimals) || decimals.length > mostDecimals(household.currency)) return NaN;
  return Number(`${whole.replace(/\D/g, '') || 0}.${decimals || 0}`);
}

/** 1.234.567, or 12,34,567 as in India. One kind of separator throughout. */
const GROUPED = /^\d{1,3}([_.,])(?:\d{2,3}\1)*\d{3}$/;

/** Where the decimals start, -1 if there are none, or null when the text can be read two ways. */
function decimalMark(text: string, { currency, locale }: MoneyFormat): number | null {
  if (text.includes('٫')) return text.indexOf('٫');
  const marks = [...text.matchAll(/[.,]/g)];
  const last = marks.at(-1);
  if (!last) return -1;
  if (marks.some(([mark]) => mark !== last[0])) return last.index; // 1.234,50
  if (marks.length > 1) return -1; // 1.234.567
  if (text.length - last.index - 1 !== 3) return last.index; // 12.5

  // 1.234: a thousand and some, or one and a bit?
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  const is = (type: 'group' | 'decimal') => parts.find((part) => part.type === type)?.value === last[0];
  const decimals = currencyDecimals(currency);
  if (decimals === 3) return is('group') ? -1 : last.index;
  return decimals > 0 && is('decimal') ? null : -1;
}

/** Cents are taken even where nobody writes them, as in 12,50 Ft: a card may still charge them. */
const mostDecimals = (currency: string) => Math.max(currencyDecimals(currency), 2);

/** An Arabic or Hindi keyboard types its own digits. */
function westernDigits(text: string): string {
  return text.replace(/\p{Nd}/gu, (digit) => {
    // Unicode keeps the ten digits of a script together, zero first.
    let value = 0;
    while (value < 9 && /\p{Nd}/u.test(String.fromCodePoint(digit.codePointAt(0)! - value - 1))) value += 1;
    return String(value);
  });
}

const forInput = ({ currency, locale }: MoneyFormat, options?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(locale, {
    minimumFractionDigits: currencyDecimals(currency),
    maximumFractionDigits: mostDecimals(currency),
    ...options,
  });

/**
 * A stored amount in an editable field: without its currency or anything between
 * the thousands, so that it's easy to retype. 42.5 -> "42,50" (de-DE).
 */
export function formatAmountInput(amount: number | string, household: MoneyFormat): string {
  const value = Number(amount);
  return Number.isFinite(value) ? forInput(household, { useGrouping: false }).format(value) : '';
}

/** The most the database has room for, in any currency. */
const LARGEST = 999_999_999_999;

/** An amount as it's stored, with the three decimals a dinar needs, or what's wrong with it. For the server. */
export function amountToStore(amount: number): { amount: number; error: null } | { amount: null; error: string } {
  if (!Number.isFinite(amount) || amount < 0) return { amount: null, error: 'Enter a valid amount' };
  if (amount > LARGEST) return { amount: null, error: 'That amount is too large' };
  return { amount: Math.round(amount * 1000) / 1000, error: null };
}

/** What to say about a typed amount that parseAmount() can't read. */
export function amountHint(household: MoneyFormat): string {
  const example = currencyDecimals(household.currency) === 0 ? 1234 : 1234.5;
  return `Write the amount like ${forInput(household).format(example).replaceAll("'", '’')}`;
}

/** The phone keyboard for an amount: without a separator where the currency has no use for one. */
export const amountInputMode = ({ currency }: MoneyFormat) =>
  currencyDecimals(currency) === 0 ? ('numeric' as const) : ('decimal' as const);
