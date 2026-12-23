import { describe, expect, it } from 'vitest';

import { CURRENCIES, currencyIn } from './currencies';

describe('CURRENCIES', () => {
  it('are real, each listed once, and in the order of their names', () => {
    const codes = CURRENCIES.map(({ value }) => value);
    expect(new Set(codes).size).toBe(codes.length);
    const real = new Set(Intl.supportedValuesOf('currency'));
    expect(codes.filter((code) => !real.has(code))).toEqual([]);
    const labels = CURRENCIES.map(({ label }) => label);
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'en')));
    expect(CURRENCIES).toContainEqual({ value: 'MKD', label: 'Macedonian denar (MKD)' });
  });

  it('know every country that people live in', () => {
    const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    const names = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
    const countries = letters
      .flatMap((first) => letters.map((second) => first + second))
      // Leaves out codes that stand for a country's former name, and groups of countries.
      .filter((code) => names.of(code) && new Intl.Locale(`und-${code}`).region === code && !NO_COUNTRY.has(code));
    expect(countries.filter((country) => !currencyIn(country))).toEqual([]);
  });

  it('know who uses the euro and who doesn’t', () => {
    for (const country of ['DE', 'HR', 'BG', 'ME', 'XK']) expect(currencyIn(country)).toBe('EUR');
    expect(currencyIn('CH')).toBe('CHF');
    expect(currencyIn('MK')).toBe('MKD');
    expect(currencyIn('??')).toBeUndefined();
  });
});

/** Unions, unknown regions, and islands without a currency or anyone to use it. */
const NO_COUNTRY = new Set('AC AN AQ CP CQ DG EA EU EZ IC QO TA UN XA XB ZZ'.split(' '));
