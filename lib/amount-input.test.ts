import { describe, expect, it } from 'vitest';

import { amountHint, amountInputMode, amountToStore, formatAmountInput, parseAmount } from './amount-input';
import { CURRENCIES } from './currencies';
import { LOCALES } from './locales';

const EUR_DE = { currency: 'EUR', locale: 'de-DE' };
const GBP_EN = { currency: 'GBP', locale: 'en-GB' };

describe('parseAmount', () => {
  it.each([
    ['1234,5', 1234.5],
    ['1.234,50', 1234.5],
    ['1.234', 1234],
    ['1.234.567', 1234567],
    ['1.234.567,89', 1234567.89],
    ['12,', 12],
    [',50', 0.5],
    ['0', 0],
    // The other way round: nobody means 1250 or 123450.
    ['12.50', 12.5],
    ['12.5', 12.5],
    ['1,234.50', 1234.5],
    // Pasted from a bank or a shop.
    ['12,50 €', 12.5],
    ['EUR 1.234,50', 1234.5],
    ['Rs. 500', 500],
    ['12,50 kr.', 12.5],
    ['1 234,50', 1234.5],
    ['1\u202f234,50', 1234.5],
    ["1'234.50", 1234.5],
    ['1’234.50', 1234.5],
    ['12,34,567.50', 1234567.5],
    // Typed on a keyboard with other digits.
    ['１２３，５', 123.5],
    ['١٬٢٣٤٫٥٠', 1234.5],
    ['१,२३४.५०', 1234.5],
  ])('reads %s as %d', (typed, amount) => {
    expect(parseAmount(typed, EUR_DE)).toBe(amount);
  });

  it.each([
    [''],
    ['.'],
    ['abc'],
    ['-12'],
    ['12-'],
    ['1,2345'],
    ['1.2.345'],
    ['12.34'.repeat(2)],
    ['1 23'],
    ['5 for 100'],
    ['12+300'],
    ['22.12.2026'],
    ['1.234,567'],
    ['1.234,567.89'],
    ['12€50'],
    // One euro twenty-three, or a thousand: "." groups here, so "," has to be the decimals.
    ['1,234'],
  ])('refuses %s instead of guessing', (typed) => {
    expect(parseAmount(typed, EUR_DE)).toBeNaN();
  });

  it('goes by the format where three digits follow a separator', () => {
    expect(parseAmount('1,234', GBP_EN)).toBe(1234);
    expect(parseAmount('1.234', GBP_EN)).toBeNaN();
    // Dinars do have three decimals.
    expect(parseAmount('1.234', { currency: 'KWD', locale: 'en-GB' })).toBe(1.234);
    expect(parseAmount('1,234', { currency: 'KWD', locale: 'en-GB' })).toBe(1234);
    expect(parseAmount('1.234', { currency: 'KWD', locale: 'de-DE' })).toBe(1234);
    expect(parseAmount('1.234', { currency: 'TND', locale: 'fr-FR' })).toBe(1.234);
    // Yen have none, so it can only be a thousand.
    expect(parseAmount('1.234', { currency: 'JPY', locale: 'ja-JP' })).toBe(1234);
    expect(parseAmount('1,234', { currency: 'JPY', locale: 'ja-JP' })).toBe(1234);
  });

  it('takes cents where nobody writes them', () => {
    expect(parseAmount('1234,50', { currency: 'HUF', locale: 'hu-HU' })).toBe(1234.5);
  });

  it('reads back what every format and currency shows for editing, and what it suggests', () => {
    for (const { value: currency } of CURRENCIES) {
      for (const locale of [...LOCALES, 'ar-EG', 'fa-IR', 'en-DE']) {
        const household = { currency, locale };
        for (const amount of [0.05, 4.5, 80, 1234.56, 120000]) {
          const shown = formatAmountInput(amount, household);
          expect([currency, locale, shown, parseAmount(shown, household)]).toEqual([currency, locale, shown, amount]);
        }
        expect(parseAmount(amountHint(household), household)).toBeGreaterThan(1000);
      }
    }
  });
});

describe('an amount for editing', () => {
  it.each([
    [42.5, 'EUR', 'de-DE', '42,50'],
    [1234.5, 'GBP', 'en-GB', '1234.50'],
    [1200, 'JPY', 'ja-JP', '1200'],
    [1.25, 'KWD', 'en-GB', '1.250'],
    // From before the household changed its currency.
    [12.34, 'JPY', 'ja-JP', '12.34'],
    [1.234, 'EUR', 'de-DE', '1,23'],
    ['12.5', 'EUR', 'de-DE', '12,50'],
  ])('shows %s %s as people type it in %s', (amount, currency, locale, shown) => {
    expect(formatAmountInput(amount, { currency, locale })).toBe(shown);
  });

  it('gets a keyboard without a separator where the currency has no cents', () => {
    expect(amountInputMode(EUR_DE)).toBe('decimal');
    expect(amountInputMode({ currency: 'IDR', locale: 'id-ID' })).toBe('numeric');
  });
});

describe('amountHint', () => {
  it.each([
    ['EUR', 'de-DE', '1.234,50'],
    ['GBP', 'en-GB', '1,234.50'],
    ['CHF', 'de-CH', '1’234.50'],
    ['JPY', 'ja-JP', '1,234'],
    ['KWD', 'en-GB', '1,234.500'],
  ])("shows an example in the household's format: %s, %s", (currency, locale, example) => {
    expect(amountHint({ currency, locale })).toBe(`Write the amount like ${example}`);
  });
});

describe('amountToStore', () => {
  it('keeps the three decimals of a dinar', () => {
    expect(amountToStore(1.2345)).toEqual({ amount: 1.235, error: null });
    expect(amountToStore(0.1 + 0.2)).toEqual({ amount: 0.3, error: null });
    expect(amountToStore(0)).toEqual({ amount: 0, error: null });
  });

  it('refuses what is no amount, or more than the database has room for', () => {
    for (const amount of [NaN, Infinity, -1, '12' as unknown as number, null as unknown as number]) {
      expect(amountToStore(amount)).toEqual({ amount: null, error: 'Enter a valid amount' });
    }
    expect(amountToStore(1e12)).toEqual({ amount: null, error: 'That amount is too large' });
  });
});
