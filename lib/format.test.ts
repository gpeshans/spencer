import { afterEach, describe, expect, it, vi } from 'vitest';

import { currencySymbol, currentMonthStartISO, formatAmountInput, formatMoney, formatShortDate, parseAmount, todayISO } from './format';

describe('amount inputs', () => {
  it.each(['de-DE', 'en-GB', 'en-AT'])('reads back exactly what it shows in %s', (locale) => {
    for (const amount of [0.05, 4.5, 80, 1234.56, 120000]) {
      expect(parseAmount(formatAmountInput(amount, locale), locale)).toBe(amount);
    }
  });

  it('takes the separators the way the household writes them', () => {
    expect(parseAmount('1.234,50', 'en-AT')).toBe(1234.5);
    expect(parseAmount('1,234.50', 'en-GB')).toBe(1234.5);
  });
});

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

describe('formatMoney and currencySymbol', () => {
  it.each([
    ['EUR', '1.234,50 €', '€'],
    ['GBP', '1.234,50 £', '£'],
    ['MKD', '1.234,50 MKD', 'MKD'],
  ])('write %s', (currency, money, symbol) => {
    const format = { currency, locale: 'de-DE' };
    // Intl puts a no-break space before the currency.
    expect(formatMoney(1234.5, format).replace(/\s/g, ' ')).toBe(money);
    expect(currencySymbol(format)).toBe(symbol);
  });
});
