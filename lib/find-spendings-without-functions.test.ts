import { describe, expect, it } from 'vitest';

import { filterConditions } from './find-spendings-without-functions';

describe('filterConditions', () => {
  it('asks for everything without a filter', () => {
    expect(filterConditions({}, ['u1'])).toEqual([]);
  });

  it('turns every filter into a condition', () => {
    expect(
      filterConditions(
        { search: 'bakery', first_day: '2026-12-01', last_day: '2026-12-31', category_keys: ['groceries', 'dining'], member: 'u1', min_amount: 5, max_amount: 50 },
        ['u1', 'u2'],
      ),
    ).toEqual([
      ['description', 'imatch', 'bakery'],
      ['spent_on', 'gte', '2026-12-01'],
      ['spent_on', 'lte', '2026-12-31'],
      ['category', 'in', '("groceries","dining")'],
      ['user_id', 'eq', 'u1'],
      ['amount', 'gte', 5],
      ['amount', 'lte', 50],
    ]);
  });

  it('looks for what is typed, not for a pattern', () => {
    expect(filterConditions({ search: '50% (*) a_b.' }, [])).toEqual([['description', 'imatch', '50% \\(\\*\\) a_b\\.']]);
  });

  it('finds former members as everyone who is not a member now', () => {
    expect(filterConditions({ former_members: true }, ['u1', 'u2'])).toEqual([['user_id', 'not.in', '("u1","u2")']]);
  });
});
