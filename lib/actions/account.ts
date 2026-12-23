'use server';

import { redirect, RedirectType } from 'next/navigation';

import { resultOf, type Result } from '@/lib/actions/result';
import { getAuthed } from '@/lib/session';

// The database decides who may delete what, and what goes along (migration 0018).

/** Deletes the account of whoever is asking, and their household if nobody else is in it. */
export async function deleteAccount(): Promise<Result> {
  const authed = await getAuthed();
  if (!authed) return { error: 'Not authorized' };
  const { error } = await authed.supabase.rpc('delete_account');
  if (error) return resultOf(error);
  // Their sessions went with the account. This browser still has its cookies, which name them.
  await authed.supabase.auth.signOut({ scope: 'local' });
  redirect('/login?deleted', RedirectType.replace);
}

/** Deletes the household of someone who is alone in it. They keep their account. */
export async function deleteMyHousehold(): Promise<Result> {
  const authed = await getAuthed();
  if (!authed) return { error: 'Not authorized' };
  const { error } = await authed.supabase.rpc('delete_household');
  return resultOf(error);
}
