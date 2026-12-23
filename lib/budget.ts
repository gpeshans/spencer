import { BUCKETS, type BucketKey } from '@/lib/categories';

// The budget: how a month's income is split between the four buckets, in percent.

export type Shares = Record<BucketKey, number>;

/** A share as typed: "33" or "33,5". Anything else counts as nothing. */
export function readShare(typed: string): number {
  const share = Number(typed.trim().replace(',', '.'));
  return share > 0 ? share : 0;
}

export const totalShare = (shares: Shares): number => BUCKETS.reduce((sum, { key }) => sum + shares[key], 0);

/** What stands between the shares and a whole, or null when they add up. */
export function shareProblem(total: number): string | null {
  const missing = 100 - Math.round(total);
  if (missing === 0) return null;
  return missing > 0 ? `${missing}% left to plan` : `${-missing}% too much`;
}

/** The next multiple of five, up or down. */
export function nudgedShare(share: number, direction: 'up' | 'down'): number {
  const next = direction === 'up' ? Math.floor(share / 5) * 5 + 5 : Math.ceil(share / 5) * 5 - 5;
  return Math.min(100, Math.max(0, next));
}
