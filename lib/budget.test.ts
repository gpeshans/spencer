import { describe, expect, it } from 'vitest';

import { nudgedShare, readShare, shareProblem, type Shares, totalShare } from '@/lib/budget';
import { BUCKETS } from '@/lib/categories';

describe('readShare', () => {
  it.each([
    ['33', 33],
    [' 33,5 ', 33.5],
    ['33.5', 33.5],
    ['', 0],
    ['-5', 0],
    ['a third', 0],
  ])('reads %j', (typed, share) => {
    expect(readShare(typed)).toBe(share);
  });
});

describe('shareProblem', () => {
  it('says how much is missing or too much', () => {
    expect(shareProblem(75)).toBe('25% left to plan');
    expect(shareProblem(105)).toBe('5% too much');
    expect(shareProblem(100)).toBeNull();
  });

  it('takes three thirds for a whole, as saving does', () => {
    expect(shareProblem(33.3 * 3)).toBeNull();
  });
});

describe('nudgedShare', () => {
  it('goes to the next multiple of five', () => {
    expect(nudgedShare(20, 'up')).toBe(25);
    expect(nudgedShare(20, 'down')).toBe(15);
    expect(nudgedShare(33, 'up')).toBe(35);
    expect(nudgedShare(33.5, 'down')).toBe(30);
  });

  it('stays between nothing and everything', () => {
    expect(nudgedShare(3, 'down')).toBe(0);
    expect(nudgedShare(0, 'down')).toBe(0);
    expect(nudgedShare(98, 'up')).toBe(100);
    expect(nudgedShare(100, 'up')).toBe(100);
  });
});

it('starts a household with the shares of migration 0019, which add up', () => {
  const shares = Object.fromEntries(BUCKETS.map((bucket) => [bucket.key, bucket.defaultTargetPct])) as Shares;
  expect(shares).toEqual({ needs: 50, wants: 30, investments: 15, savings: 5 });
  expect(totalShare(shares)).toBe(100);
});
