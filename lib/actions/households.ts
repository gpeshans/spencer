'use server';

import { revalidatePath } from 'next/cache';

import { householdProblem, type HouseholdInput } from '@/lib/households';
import { getAuthed, getGroupContext } from '@/lib/session';

type Result = { error: string | null };

/** The functions of migrations 0011 and 0012 raise these with a message meant to be read. */
const READABLE = new Set(['22023', '23505', '42501', 'P0002']);

function resultOf(error: { code: string; message: string } | null): Result {
  if (error) {
    if (READABLE.has(error.code)) return { error: error.message };
    console.error('household action failed:', error.code, error.message);
    return { error: 'Something went wrong. Please try again.' };
  }
  // The settings reach every screen through the layout.
  revalidatePath('/', 'layout');
  return { error: null };
}

/** The same settings, as the arguments of the database functions. */
const settingsArgs = (input: HouseholdInput) => ({
  new_name: input.name.trim(),
  new_currency: input.currency,
  new_locale: input.locale,
  new_time_zone: input.timeZone,
});

/** A household for someone who has just signed up. The database allows it once, while sign-up is open. */
export async function createHousehold(input: HouseholdInput): Promise<Result> {
  const authed = await getAuthed();
  if (!authed) return { error: 'Not authorized' };
  const problem = householdProblem(input);
  if (problem) return { error: problem };
  const { error } = await authed.supabase.rpc('create_household', settingsArgs(input));
  return resultOf(error);
}

/** The owner's own household. The database checks that they are its owner. */
export async function saveMyHousehold(input: HouseholdInput): Promise<Result> {
  const ctx = await getGroupContext();
  if (!ctx?.isOwner) return { error: 'Not authorized' };
  const problem = householdProblem(input);
  if (problem) return { error: problem };
  const { error } = await ctx.supabase.rpc('owner_save_household', settingsArgs(input));
  return resultOf(error);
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
    ...settingsArgs(input),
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

/** Lets anyone start a household, or only people on the allow-list. */
export async function setSignupOpen(open: boolean): Promise<Result> {
  const supabase = await adminClient();
  if (!supabase) return { error: 'Not authorized' };
  const { error } = await supabase.rpc('admin_set_signup_open', { is_open: open });
  return resultOf(error);
}
