import { amountHint, parseAmount } from '@/lib/amount-input';
import type { MoneyFormat } from '@/lib/format';

/** What the spending forms hold while someone types. */
export type SpendingFieldValues = {
  /** Raw text, parsed when it's saved so the locale round-trips. */
  amount: string;
  category: string | null;
  description: string;
  /** 'yyyy-MM-dd'. */
  date: string;
};

type SpendingInput = { amount: number; category: string; description: string; spentOn: string };

/** The spending a form holds, or what it still needs. The server checks it again. */
export function readSpending(
  { amount: typed, category, description, date }: SpendingFieldValues,
  household: MoneyFormat,
): { spending: SpendingInput; error: null } | { spending: null; error: string } {
  const amount = typed.trim() ? parseAmount(typed, household) : 0;
  if (Number.isNaN(amount)) return { spending: null, error: amountHint(household) };
  if (amount === 0) return { spending: null, error: 'Enter an amount' };
  if (!category) return { spending: null, error: 'Pick a category' };
  if (!date) return { spending: null, error: 'Pick a date' };
  return { spending: { amount, category, description, spentOn: date }, error: null };
}
