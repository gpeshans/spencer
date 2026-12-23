import { afterEach, describe, expect, it, vi } from 'vitest';

import { CURRENCIES } from './currencies';
import { currencyDecimals, currencySymbol, currentMonthStartISO, formatMoney, formatMoneyShort, formatRounded, formatShortDate, todayISO, withBreak } from './format';
import { LOCALES } from './locales';

describe('dates', () => {
  afterEach(() => void vi.useRealTimers());

  it("follow the household's time zone, not the server's", () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T23:30:00Z') });
    expect(todayISO('Europe/London')).toBe('2026-12-31');
    expect(todayISO('Europe/Skopje')).toBe('2027-01-01');
    expect(currentMonthStartISO('Europe/Skopje')).toBe('2027-01-01');
    expect(formatShortDate('2026-12-31T23:30:00Z', { locale: 'en-GB', timeZone: 'Europe/London' })).toBe('31/12/2026');
    expect(formatShortDate('2026-12-31T23:30:00Z', { locale: 'de-DE', timeZone: 'Europe/Skopje' })).toBe('01.01.2027');
  });
});

// Intl puts no-break spaces of two widths into amounts.
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('formatMoney and currencySymbol', () => {
  it.each([
    ['EUR', 'de-DE', '1.234,50 €', '€'],
    ['GBP', 'de-DE', '1.234,50 £', '£'],
    ['MKD', 'de-DE', '1.234,50 MKD', 'MKD'],
    ['MKD', 'en-AT', 'MKD 1.234,50', 'MKD'],
    ['USD', 'en-US', '$1,234.50', '$'],
    ['CAD', 'fr-CA', '1 234,50 $', '$'],
    ['CHF', 'de-CH', 'CHF 1’234.50', 'CHF'],
    ['INR', 'en-IN', '₹1,234.50', '₹'],
    ['PLN', 'pl-PL', '1234,50 zł', 'zł'],
    ['JPY', 'en-US', '¥1,235', '¥'],
    ['HUF', 'hu-HU', '1235 Ft', 'Ft'],
    ['IDR', 'id-ID', 'Rp 1.235', 'Rp'],
    ['KWD', 'en-GB', 'KWD 1,234.500', 'KWD'],
    ['XCG', 'en-US', 'XCG 1,234.50', 'XCG'],
  ])('write %s in %s', (currency, locale, money, symbol) => {
    const household = { currency, locale };
    expect(plain(formatMoney(1234.5, household))).toBe(money);
    expect(currencySymbol(household)).toBe(symbol);
  });

  it('put the minus first, but not before nothing', () => {
    expect(plain(formatMoney(-80, { currency: 'EUR', locale: 'en-AT' }))).toBe('-€ 80,00');
    expect(plain(formatMoney(-80, { currency: 'SEK', locale: 'sv-SE' }))).toBe('-80,00 kr');
    expect(plain(formatMoney(-0.001, { currency: 'EUR', locale: 'de-DE' }))).toBe('0,00 €');
    expect(plain(formatMoney(-0.4, { currency: 'JPY', locale: 'en-US' }))).toBe('¥0');
  });

  it('write the code for the sign if asked', () => {
    const household = { currency: 'TRY', locale: 'tr-TR', isCode: true };
    expect(plain(formatMoney(1234.5, household))).toBe('TRY 1.234,50');
    expect(plain(formatMoneyShort(2_500_000, household))).toBe('2,5 Mn TRY');
  });

  it('show nothing as zero', () => {
    for (const amount of [null, undefined, 'x', NaN]) {
      expect(plain(formatMoney(amount, { currency: 'EUR', locale: 'de-DE' }))).toBe('0,00 €');
    }
  });

  it('keep a letter and a digit apart in every format, as not every browser does', () => {
    for (const { value: currency } of CURRENCIES) {
      for (const locale of LOCALES) {
        const text = formatMoney(1234567.891, { currency, locale });
        expect(text).not.toMatch(/\p{L}\.?\d|\d\p{L}|'/u);
        // As many decimals as people write.
        const decimals = currencyDecimals(currency);
        expect(text.replace(/\D/g, '')).toBe(decimals === 0 ? '1234568' : decimals === 2 ? '123456789' : '1234567891');
      }
    }
  });
});

describe('formatMoneyShort', () => {
  it.each([
    [0, 'EUR', 'de-DE', '0 €'],
    [1500, 'EUR', 'de-DE', '1.500 €'],
    [-1500, 'EUR', 'de-DE', '-1.500 €'],
    // Between two whole amounts, a rounded one would be in the wrong place.
    [2.5, 'EUR', 'de-DE', '2,50 €'],
    [0.5, 'KWD', 'en-GB', 'KWD 0.500'],
    [1_250_000, 'EUR', 'de-DE', '1,25 Mio. €'],
    [120_000_000, 'IDR', 'id-ID', 'Rp 120 jt'],
    [-3_000_000, 'JPY', 'en-US', '-¥3M'],
  ])('writes %s %s in %s as %s', (amount, currency, locale, text) => {
    expect(plain(formatMoneyShort(amount, { currency, locale }))).toBe(text);
  });
});

describe('withBreak', () => {
  it.each([
    ['PLN', 'pl-PL', '-1234567', '-1~234~567,00 zł'],
    ['CHF', 'de-CH', '1234.5', 'CHF 1’234.50'],
    ['EUR', 'de-DE', '1234.5', '1.234,50 €'],
  ])('keeps the digits of an amount in %s in %s together', (currency, locale, amount, text) => {
    expect(withBreak(formatMoney(amount, { currency, locale })).replace(/\u00a0/g, '~')).toBe(text);
  });
});

describe('formatRounded', () => {
  it('never shows a minus before nothing', () => {
    expect(formatRounded(1234.56, 1, 'de-DE')).toBe('1.234,6');
    expect(formatRounded(-0.4, 0, 'de-DE')).toBe('0');
    expect(formatRounded(-1.4, 0, 'de-DE')).toBe('-1');
  });
});
