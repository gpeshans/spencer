import { describe, expect, it } from 'vitest';

import { lookInto, NO_PICKS, pick, sortSpendings } from './month-view';

const row = (id: string, bucket: string, category: string, user_id: string, amount: number, spent_on: string) => ({ id, bucket, category, user_id, amount, spent_on });
// The latest first, as they are loaded.
const spendings = [
  row('a', 'needs', 'groceries', 'ada', 40, '2026-12-20'),
  row('b', 'wants', 'dining', 'ada', 25, '2026-12-20'),
  row('c', 'needs', 'groceries', 'ben', 10, '2026-12-12'),
  row('d', 'needs', 'utilities', 'ben', 40, '2026-12-01'),
];
const ids = (rows: { id: string }[]) => rows.map(({ id }) => id).join('');

describe('pick', () => {
  it('picks one of each kind, and swaps it for another of the same kind', () => {
    const both = pick(pick(NO_PICKS, 'category', 'groceries'), 'person', 'ada');
    expect(both).toEqual({ bucket: null, category: 'groceries', person: 'ada' });
    expect(pick(both, 'category', 'dining')).toEqual({ bucket: null, category: 'dining', person: 'ada' });
  });

  it('lets go of what is picked already', () => {
    expect(pick({ bucket: 'needs', category: 'groceries', person: null }, 'category', 'groceries')).toEqual({ bucket: 'needs', category: null, person: null });
  });

  it('lets go of a category when a bucket is picked', () => {
    expect(pick({ bucket: null, category: 'dining', person: 'ada' }, 'bucket', 'needs')).toEqual({ bucket: 'needs', category: null, person: 'ada' });
  });
});

describe('lookInto', () => {
  it('shows everything when nothing is picked', () => {
    const { byCategory, byMember, listed } = lookInto(spendings, NO_PICKS);
    expect(byCategory).toEqual([{ category: 'groceries', total: 50 }, { category: 'utilities', total: 40 }, { category: 'dining', total: 25 }]);
    expect(byMember).toEqual([{ userId: 'ada', total: 65 }, { userId: 'ben', total: 50 }]);
    expect(ids(listed)).toBe('abcd');
  });

  it('lists what matches all the picks', () => {
    expect(ids(lookInto(spendings, { bucket: 'needs', category: null, person: null }).listed)).toBe('acd');
    expect(ids(lookInto(spendings, { bucket: 'needs', category: 'groceries', person: 'ben' }).listed)).toBe('c');
  });

  it('splits a category by person, and still shows the other categories', () => {
    const { byCategory, byMember } = lookInto(spendings, { bucket: null, category: 'groceries', person: null });
    expect(byMember).toEqual([{ userId: 'ada', total: 40 }, { userId: 'ben', total: 10 }]);
    expect(byCategory.map(({ category }) => category)).toEqual(['groceries', 'utilities', 'dining']);
  });

  it("splits a person's spendings by category, and still shows the other people", () => {
    const { byCategory, byMember } = lookInto(spendings, { bucket: null, category: null, person: 'ben' });
    expect(byCategory).toEqual([{ category: 'utilities', total: 40 }, { category: 'groceries', total: 10 }]);
    expect(byMember.map(({ userId }) => userId)).toEqual(['ada', 'ben']);
  });
});

describe('sortSpendings', () => {
  it.each([
    ['newest', 'abcd'],
    ['oldest', 'dcab'],
    ['highest', 'adbc'],
    ['lowest', 'cbad'],
  ] as const)('puts the %s first, and the latest first among equals', (sort, order) => {
    expect(ids(sortSpendings(spendings, sort))).toBe(order);
    expect(ids(spendings)).toBe('abcd');
  });
});
