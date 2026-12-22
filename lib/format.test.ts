import { describe, expect, it } from 'vitest';

import { currencySymbol, formatAmountInput, formatMoney, parseAmount } from './format';

describe('amount inputs', () => {
  it('reads back exactly what it shows', () => {
    for (const amount of [0.05, 4.5, 80, 1234.56, 120000]) {
      expect(parseAmount(formatAmountInput(amount))).toBe(amount);
    }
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
