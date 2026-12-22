import { describe, expect, it } from 'vitest';

import { CURRENCIES, householdProblem, LOCALES } from './households';

const VALID = { name: 'Family', currency: 'EUR', locale: 'de-DE', timeZone: 'Europe/Berlin' };

describe('householdProblem', () => {
  it('accepts everything the screen offers', () => {
    for (const { value: currency } of CURRENCIES) {
      for (const { value: locale } of LOCALES) {
        expect(householdProblem({ ...VALID, currency, locale, timeZone: 'Europe/Skopje' })).toBeNull();
      }
    }
  });

  it('accepts other valid values, set in the database', () => {
    expect(householdProblem({ ...VALID, currency: 'USD', locale: 'en-US', timeZone: 'America/New_York' })).toBeNull();
  });

  it.each([
    [{ name: '  ' }, 'Enter a name'],
    [{ name: 'x'.repeat(81) }, 'Use at most 80 characters for the name'],
    [{ currency: 'euro' }, 'Pick a currency'],
    [{ locale: 'nonsense' }, 'Pick a number and date format'],
    [{ locale: '' }, 'Pick a number and date format'],
    [{ timeZone: 'Mars/Base' }, 'Pick a time zone'],
    [{ timeZone: '' }, 'Pick a time zone'],
  ])('refuses %o', (change, problem) => {
    expect(householdProblem({ ...VALID, ...change })).toBe(problem);
  });

  it('labels each format the way it really looks', () => {
    for (const { value, label } of LOCALES) {
      const amount = new Intl.NumberFormat(value, { minimumFractionDigits: 2 }).format(1234.5);
      const date = new Intl.DateTimeFormat(value, { day: 'numeric', month: 'long' }).format(new Date(2026, 11, 22));
      expect(label).toBe(`${amount} · ${date}`);
    }
  });
});
