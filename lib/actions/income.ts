'use server';

import { revalidatePath } from 'next/cache';

import { failed, type Result } from '@/lib/actions/result';
import { amountToStore } from '@/lib/amount-input';
import { getCategories } from '@/lib/categories-data';
import { currentMonthStartISO } from '@/lib/format';
import { getGroupContext } from '@/lib/session';

export async function saveIncome(
  items: { category: string; amount: number }[],
): Promise<Result> {
  const ctx = await getGroupContext();
  if (!ctx) return { error: 'Not authorized' };

  // Effective from the start of the current month -> applies this month onward,
  // leaving previous months' reports unchanged.
  const effective_from = currentMonthStartISO(ctx.household.timeZone);

  const { income } = await getCategories();
  const allowed = new Set(income.filter((c) => c.active).map((c) => c.key));

  const rows = [];
  for (const { category, amount: typed } of items) {
    if (!allowed.has(category)) continue;
    const { amount, error } = amountToStore(typed);
    if (error !== null) return { error };
    // group_id is explicit so the upsert conflict target is complete.
    rows.push({ group_id: ctx.profile.group_id, category, amount, effective_from });
  }
  if (rows.length === 0) return { error: null };

  const { error } = await ctx.supabase
    .from('income')
    .upsert(rows, { onConflict: 'group_id,category,effective_from' });
  if (error) return failed(error);

  revalidatePath('/income');
  revalidatePath('/overview');
  revalidatePath('/year');
  return { error: null };
}
