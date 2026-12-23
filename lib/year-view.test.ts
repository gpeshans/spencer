import { describe, expect, it } from 'vitest';

import { aboveAverage, averageMonth, categoryYears, monthsToShow, unitFor } from './year-view';

/** Twelve months of which only these have something. */
const months = (amounts: Record<number, number>) => Array.from({ length: 12 }, (_, month) => amounts[month + 1] ?? 0);

describe('categoryYears', () => {
  it('adds up each category by month, the biggest first', () => {
    const rows = [
      { category: 'dining', amount: 10, spent_on: '2026-01-31' },
      { category: 'groceries', amount: 20.5, spent_on: '2026-01-01' },
      { category: 'groceries', amount: 9.5, spent_on: '2026-12-31' },
      { category: 'groceries', amount: 1, spent_on: '2026-01-02' },
    ];
    expect(categoryYears(rows)).toEqual([
      { category: 'groceries', total: 31, months: months({ 1: 21.5, 12: 9.5 }) },
      { category: 'dining', total: 10, months: months({ 1: 10 }) },
    ]);
  });
});

describe('monthsToShow', () => {
  const used = [{ months: months({ 3: 5 }) }, { months: months({ 6: 5 }) }];

  it('goes from the first month with something to the last', () => {
    expect(monthsToShow(used, null)).toEqual([2, 3, 4, 5]);
  });

  it('goes on to the current month', () => {
    expect(monthsToShow(used, 7)).toEqual([2, 3, 4, 5, 6, 7]);
  });

  it('shows a month to come if it has something already', () => {
    expect(monthsToShow(used, 2)).toEqual([2, 3, 4, 5]);
  });
});

describe('averageMonth', () => {
  it('counts the months without anything, and leaves out the one that is not over', () => {
    expect(averageMonth(months({ 1: 90, 3: 30, 4: 1000 }), [0, 1, 2, 3], 3)).toBe(40);
  });

  it('counts all months of a year that is over', () => {
    expect(averageMonth(months({ 11: 10, 12: 30 }), [10, 11], null)).toBe(20);
  });

  it('has nothing to go by in the first month', () => {
    expect(averageMonth(months({ 1: 90 }), [0], 0)).toBeNull();
  });
});

describe('aboveAverage', () => {
  it.each([
    [100, 100, 0],
    [110, 100, 0],
    [150, 100, 0.5],
    [200, 100, 1],
    [900, 100, 1],
    [20, 100, 0],
    [50, 0, 0],
    [50, null, 0],
  ])('%d next to %d', (amount, average, above) => {
    expect(aboveAverage(amount, average)).toBeCloseTo(above);
  });
});

describe('unitFor', () => {
  it.each([
    ['euros', 4_327, { size: 1, name: null, decimals: 0 }],
    ['denars', 358_301, { size: 1_000, name: 'thousands', decimals: 1 }],
    ['won', 4_500_000, { size: 1_000, name: 'thousands', decimals: 0 }],
    ['very many rupiah', 150_000_000, { size: 1_000_000, name: 'millions', decimals: 1 }],
  ])('counts %s in what stays short', (_, largest, unit) => {
    expect(unitFor(largest)).toEqual(unit);
  });
});
