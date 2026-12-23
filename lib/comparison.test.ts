import { describe, expect, it } from 'vitest';

import { compare, comparisonLabel, monthBefore, yearBefore } from './comparison';

const month = (year: number, number: number) => new Date(year, number - 1, 1);

describe('monthBefore', () => {
  it('goes up to the same day while the month is not over', () => {
    expect(monthBefore(month(2026, 12), '2026-12-23', 'en-GB')).toEqual({
      start: '2026-11-01',
      end: '2026-11-23',
      than: 'by 23 November',
      startsBy: '2026-11-07',
    });
  });

  it('takes the whole month once the month is over', () => {
    expect(monthBefore(month(2026, 11), '2026-12-23', 'en-GB')).toMatchObject({ start: '2026-10-01', end: '2026-10-31', than: 'in October' });
  });

  it('crosses the year', () => {
    expect(monthBefore(month(2027, 1), '2027-01-05', 'en-GB')).toMatchObject({ start: '2026-12-01', end: '2026-12-05', than: 'by 5 December' });
  });

  it.each([
    ['on its last day', '2026-12-31', '2026-11-30', 'in November'],
    ['on the last day of the shorter one', '2026-12-30', '2026-11-30', 'in November'],
    ['the day before that', '2026-12-29', '2026-11-29', 'by 29 November'],
  ])('compares with a shorter month %s', (_, today, end, than) => {
    expect(monthBefore(month(2026, 12), today, 'en-GB')).toMatchObject({ end, than });
  });

  it('compares the end of March with all of February', () => {
    expect(monthBefore(month(2027, 3), '2027-03-30', 'en-GB')).toMatchObject({ end: '2027-02-28', than: 'in February' });
  });

  it('has nothing for a month yet to come', () => {
    expect(monthBefore(month(2027, 1), '2026-12-23', 'en-GB')).toBeNull();
  });
});

describe('yearBefore', () => {
  const year = (number: number) => new Date(number, 0, 1);

  it('goes up to the same day while the year is not over', () => {
    expect(yearBefore(year(2026), '2026-12-23', 'en-GB')).toEqual({
      start: '2025-01-01',
      end: '2025-12-23',
      than: 'by 23 Dec 2025',
      startsBy: '2025-01-31',
    });
  });

  it.each([
    ['a year that is over', 2025, '2026-12-23', { start: '2024-01-01', end: '2024-12-31', than: 'in 2024' }],
    ['the last day', 2026, '2026-12-31', { end: '2025-12-31', than: 'in 2025' }],
    ['a day that the year before does not have', 2028, '2028-02-29', { end: '2027-02-28', than: 'by 28 Feb 2027' }],
  ])('copes with %s', (_, number, today, before) => {
    expect(yearBefore(year(number), today, 'en-GB')).toMatchObject(before);
  });

  it('has nothing for a year yet to come', () => {
    expect(yearBefore(year(2027), '2026-12-23', 'en-GB')).toBeNull();
  });
});

describe('compare', () => {
  const before = { start: '2026-11-01', end: '2026-11-23', than: 'by 23 November', startsBy: '2026-11-07' };
  const row = (spent_on: string, amount: number) => ({ spent_on, amount });

  it('leaves out what is recorded for the days to come', () => {
    const rows = [row('2026-12-24', 500), row('2026-12-23', 30), row('2026-12-01', 20)];
    expect(compare(rows, [row('2026-11-07', 40)], before, '2026-12-23')).toEqual({ spent: 50, before: 40, than: 'by 23 November' });
  });

  it('says nothing if the household only began on the way', () => {
    expect(compare([row('2026-12-01', 20)], [row('2026-11-08', 40)], before, '2026-12-23')).toBeNull();
    expect(compare([row('2026-12-01', 20)], [], before, '2026-12-23')).toBeNull();
    expect(compare([row('2026-12-01', 20)], [], null, '2026-12-23')).toBeNull();
  });
});

describe('comparisonLabel', () => {
  const euros = { currency: 'EUR', locale: 'en-GB' };

  it.each([
    [900, 1000, '€100.00 less spent than in November'],
    [1000.5, 900, '€100.50 more spent than in November'],
    [0.1 + 0.2, 0.3, 'As much spent as in November'],
  ])('says how %d compares with %d', (spent, before, label) => {
    expect(comparisonLabel({ spent, before, than: 'in November' }, euros)).toBe(label);
  });

  it.each([[0, 100], [100, 0], [0, 0]])('says nothing for %d and %d', (spent, before) => {
    expect(comparisonLabel({ spent, before, than: 'in November' }, euros)).toBeNull();
  });
});
