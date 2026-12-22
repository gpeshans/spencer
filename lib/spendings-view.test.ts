import { describe, expect, it } from 'vitest';

import { amountsLabel, changeView, datePresets, datesLabel, filterArgs, FORMER, hasFilters, NO_FILTERS, readView, viewHref } from './spendings-view';

const known = { categories: ['groceries', 'dining', 'kids & pets'], members: ['m-1', 'm-2'] };
const usual = readView({}, known);
/** A view the way the page gets it: from its own address. */
const reopened = (href: string) => {
  const params: Record<string, string[]> = {};
  for (const [name, value] of new URL(href, 'http://spencer.test').searchParams) (params[name] ??= []).push(value);
  return readView(params, known);
};

describe('the address of a view', () => {
  it('is just the page while nothing is chosen', () => {
    expect(viewHref(usual)).toBe('/spendings');
    expect(viewHref({})).toBe('/spendings');
    expect(hasFilters(usual)).toBe(false);
  });

  it('brings every choice back', () => {
    const view = {
      search: 'Леб & 50% off',
      from: '2026-02-01',
      to: '2026-02-28',
      categories: ['groceries', 'kids & pets'],
      person: 'm-2',
      min: 4.5,
      max: 120,
      sort: 'highest' as const,
      page: 3,
    };
    expect(reopened(viewHref(view))).toEqual(view);
    expect(hasFilters(view)).toBe(true);
  });

  it('can point another page at a few of them', () => {
    expect(viewHref({ from: '2026-02-01', to: '2026-02-28', categories: ['dining'] })).toBe(
      '/spendings?from=2026-02-01&to=2026-02-28&category=dining',
    );
  });

  it.each([
    ['a day that does not exist', { from: '2026-02-30' }],
    ['a year that is still being typed', { from: '0202-12-01', to: '0000-01-01' }],
    ['something that is no day at all', { from: 'yesterday', to: "'; drop table spendings" }],
    ['an amount that is no number', { min: 'abc', max: '' }],
    ['an amount of nothing or less', { min: '-5', max: '0' }],
    ['an endless amount', { max: 'Infinity' }],
    ['a category or person the household does not have', { category: ['gone', 'nope'], person: 'm-9' }],
    ['an unknown order', { sort: 'random' }],
    ['an impossible page', { page: '-1' }],
    ['half a page', { page: '1.5' }],
    ['a page too far away to count', { page: '1e300' }],
    ['only spaces to search for', { q: '   ' }],
  ])('ignores %s', (_, params) => {
    expect(readView(params, known)).toEqual(usual);
  });

  it('takes the first of a choice that is there twice, and each category once', () => {
    expect(readView({ q: ['one', 'two'], category: ['dining', 'groceries', 'dining'] }, known)).toEqual({
      ...usual,
      search: 'one',
      categories: ['groceries', 'dining'],
    });
  });

  it('leaves out what Postgres could not store', () => {
    expect(readView({ q: ' a\0b ' }, known).search).toBe('ab');
  });
});

describe('changing a view', () => {
  const onPageThree = { ...usual, search: 'shoe', sort: 'highest' as const, page: 3 };

  it('starts on the first page again when other spendings or another order are chosen', () => {
    expect(changeView(onPageThree, { person: 'm-1' })).toEqual({ ...onPageThree, person: 'm-1', page: 1 });
    expect(changeView(onPageThree, { sort: 'newest' })).toEqual({ ...onPageThree, sort: 'newest', page: 1 });
  });

  it('stays on its page when nothing really changed', () => {
    expect(changeView(onPageThree, {})).toEqual(onPageThree);
    expect(changeView(onPageThree, { search: 'shoe', categories: [] })).toEqual(onPageThree);
    expect(changeView(onPageThree, { page: 4 })).toEqual({ ...onPageThree, page: 4 });
  });

  it('clears the filters but keeps the order', () => {
    expect(changeView(onPageThree, NO_FILTERS)).toEqual({ ...usual, sort: 'highest' });
  });
});

describe('what the database is asked', () => {
  it('is nothing while nothing is chosen', () => {
    expect(filterArgs(usual)).toEqual({});
  });

  it('is every filter, and never the order or the page', () => {
    expect(
      filterArgs({ search: 'shoe', from: '2026-01-01', to: '2026-01-31', categories: ['dining'], person: 'm-1', min: 5, max: 10, sort: 'lowest', page: 2 }),
    ).toEqual({
      search: 'shoe',
      first_day: '2026-01-01',
      last_day: '2026-01-31',
      category_keys: ['dining'],
      member: 'm-1',
      min_amount: 5,
      max_amount: 10,
    });
  });

  it('knows people who left from members', () => {
    expect(filterArgs({ ...usual, person: FORMER })).toEqual({ former_members: true });
  });

  it('looks between two days or amounts, whichever comes first', () => {
    expect(filterArgs({ ...usual, from: '2026-02-01', to: '2026-01-15', min: 60, max: 7 })).toEqual({
      first_day: '2026-01-15',
      last_day: '2026-02-01',
      min_amount: 7,
      max_amount: 60,
    });
  });
});

describe('a view in words', () => {
  it.each([
    [null, null, 'All dates'],
    ['2026-12-01', '2026-12-31', 'December 2026'],
    ['2028-02-01', '2028-02-29', 'February 2028'],
    ['2026-01-01', '2026-12-31', '2026'],
    ['2026-12-03', '2026-12-14', '3 Dec 2026 – 14 Dec 2026'],
    ['2026-12-14', '2026-12-03', '3 Dec 2026 – 14 Dec 2026'],
    ['2026-11-01', '2026-12-31', '1 Nov 2026 – 31 Dec 2026'],
    ['2026-12-03', '2026-12-03', '3 Dec 2026'],
    ['2026-12-03', null, 'Since 3 Dec 2026'],
    [null, '2026-12-03', 'Until 3 Dec 2026'],
  ])('%s to %s is "%s"', (from, to, label) => {
    expect(datesLabel({ from, to }, 'en-GB')).toBe(label);
  });

  it.each([
    [null, null, 'Any amount'],
    [10, 50, '£10.00 – £50.00'],
    [50, 10, '£10.00 – £50.00'],
    [10, 10, '£10.00'],
    [10, null, '£10.00 or more'],
    [null, 50, 'Up to £50.00'],
  ])('%s to %s is "%s"', (min, max, label) => {
    expect(amountsLabel({ min, max }, { currency: 'GBP', locale: 'en-GB' })).toBe(label);
  });

  it('offers whole months and years around today, also in January', () => {
    expect(datePresets('2026-01-31')).toEqual([
      { label: 'All dates', from: null, to: null },
      { label: 'This month', from: '2026-01-01', to: '2026-01-31' },
      { label: 'Last month', from: '2025-12-01', to: '2025-12-31' },
      { label: 'This year', from: '2026-01-01', to: '2026-12-31' },
      { label: 'Last year', from: '2025-01-01', to: '2025-12-31' },
    ]);
    // A month shorter than today's date.
    expect(datePresets('2026-03-31')[2]).toEqual({ label: 'Last month', from: '2026-02-01', to: '2026-02-28' });
  });
});
