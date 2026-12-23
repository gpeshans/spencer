import type { SpendingsSort } from '@/lib/spendings-view';
import { totalsByCategory, totalsByUser } from '@/lib/totals';
import type { CategoryTotal, MemberTotal } from '@/types/models';

/** What is picked on the Month page to look into: one of each at most. */
export interface Picks {
  bucket: string | null;
  category: string | null;
  /** The id of who recorded it. */
  person: string | null;
}

export const NO_PICKS: Picks = { bucket: null, category: null, person: null };

/** Picks something, or lets go of it if it was picked already. */
export function pick(picks: Picks, kind: keyof Picks, key: string): Picks {
  if (picks[kind] === key) return { ...picks, [kind]: null };
  // A bucket is the wider choice. Kept beside a category of another one, it would leave nothing.
  return { ...picks, ...(kind === 'bucket' && { category: null }), [kind]: key };
}

type Row = { bucket: string; category: string; user_id: string; amount: number; spent_on: string };

/**
 * What the page shows for these picks. A chart goes by what is picked in the
 * other ones only, so that it goes on showing what else there is to pick.
 */
export function lookInto<T extends Row>(
  spendings: T[],
  { bucket, category, person }: Picks,
): { byCategory: CategoryTotal[]; byMember: MemberTotal[]; listed: T[] } {
  const inBucket = spendings.filter((row) => bucket === null || row.bucket === bucket);
  const isOfCategory = (row: T) => category === null || row.category === category;
  const isOfPerson = (row: T) => person === null || row.user_id === person;
  return {
    byCategory: totalsByCategory(inBucket.filter(isOfPerson)),
    byMember: totalsByUser(inBucket.filter(isOfCategory)),
    listed: inBucket.filter((row) => isOfCategory(row) && isOfPerson(row)),
  };
}

/** Spendings that come with the latest first, in another order. Among equals that stays so, as on the Spendings page. */
export function sortSpendings<T extends Row>(spendings: T[], sort: SpendingsSort): T[] {
  const byAmount = (a: T, b: T) => Number(a.amount) - Number(b.amount);
  const compare = {
    newest: () => 0,
    oldest: (a: T, b: T) => a.spent_on.localeCompare(b.spent_on),
    highest: (a: T, b: T) => byAmount(b, a),
    lowest: byAmount,
  }[sort];
  return [...spendings].sort(compare);
}
