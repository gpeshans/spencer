import { describe, expect, it } from 'vitest';

import { readSpending } from './spending-input';

const EUR = { currency: 'EUR', locale: 'de-DE' };
const filled = { amount: '1.234,50', category: 'dining', description: 'Lunch', date: '2026-12-22' };

describe('readSpending', () => {
  it("reads a filled form in the household's number format", () => {
    const spending = { amount: 1234.5, category: 'dining', description: 'Lunch', spentOn: '2026-12-22' };
    expect(readSpending(filled, EUR)).toEqual({ spending, error: null });
    expect(readSpending({ ...filled, amount: '1,234.50' }, { currency: 'GBP', locale: 'en-GB' })).toEqual({ spending, error: null });
  });

  it.each([
    ['an amount', { amount: '' }, 'Enter an amount'],
    ['an amount above zero', { amount: '0' }, 'Enter an amount'],
    ['an amount it can read', { amount: '12 34' }, 'Write the amount like 1.234,50'],
    ['a category', { category: null }, 'Pick a category'],
    ['a date', { date: '' }, 'Pick a date'],
  ])('asks for %s', (_name, missing, error) => {
    expect(readSpending({ ...filled, ...missing }, EUR)).toEqual({ spending: null, error });
  });
});
