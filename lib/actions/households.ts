'use server';

import { revalidatePath } from 'next/cache';

import { householdProblem, type HouseholdInput } from '@/lib/households';
import { getGroupContext } from '@/lib/session';

type Result = { error: string | null };

/** The functions of migration 0011 raise these with a message meant for the admin. */
const READABLE = new Set(['22023', '23505', '42501', 'P0002']);

function resultOf(error: { code: string; message: string } | null): Result {
  if (error) {
    if (READABLE.has(error.code)) return { error: error.message };
    console.error('household admin action failed:', error.code, error.message);
    return { error: 'Something went wrong. Please try again.' };
  }
  // The settings reach every screen through the layout.
  revalidatePath('/', 'layout');
  return { error: null };
}

/** The admin's Supabase client, or null. The database checks again on every call. */
async function adminClient() {
  const ctx = await getGroupContext();
  return ctx?.isAdmin ? ctx.supabase : null;
}

/** Creates a household (id is null) or changes its settings. */
export async function saveHousehold(id: string | null, input: HouseholdInput): Promise<Result> {
  const supabase = await adminClient();
  if (!supabase) return { error: 'Not authorized' };
  const problem = householdProblem(input);
  if (problem) return { error: problem };

  const { error } = await supabase.rpc('admin_save_household', {
    household: id,
    new_name: input.name.trim(),
    new_currency: input.currency,
    new_locale: input.locale,
    new_time_zone: input.timeZone,
  });
  return resultOf(error);
}

export async function addPerson(householdId: string, email: string): Promise<Result> {
  const supabase = await adminClient();
  if (!supabase) return { error: 'Not authorized' };
  const { error } = await supabase.rpc('admin_add_person', { household: householdId, new_email: email });
  return resultOf(error);
}

export async function removePerson(email: string): Promise<Result> {
  const supabase = await adminClient();
  if (!supabase) return { error: 'Not authorized' };
  const { error } = await supabase.rpc('admin_remove_person', { old_email: email });
  return resultOf(error);
}
