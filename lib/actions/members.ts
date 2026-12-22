'use server';

import { resultOf, type Result } from '@/lib/actions/result';
import { getAuthed } from '@/lib/session';

// The database decides who may do each of these (migration 0013): the owner,
// or whoever is asking for themselves.

/** A new invite link's token. It can't be read again later. */
export async function createInvite(): Promise<Result & { token: string | null }> {
  const authed = await getAuthed();
  if (!authed) return { error: 'Not authorized', token: null };
  const { data, error } = await authed.supabase.rpc('create_invite');
  return { ...resultOf(error), token: data };
}

export async function cancelInvite(id: string): Promise<Result> {
  const authed = await getAuthed();
  if (!authed) return { error: 'Not authorized' };
  const { error } = await authed.supabase.rpc('cancel_invite', { invite: id });
  return resultOf(error);
}

export async function acceptInvite(token: string): Promise<Result> {
  const authed = await getAuthed();
  if (!authed) return { error: 'Not authorized' };
  const { error } = await authed.supabase.rpc('accept_invite', { token });
  return resultOf(error);
}

export async function removeMember(id: string): Promise<Result> {
  const authed = await getAuthed();
  if (!authed) return { error: 'Not authorized' };
  const { error } = await authed.supabase.rpc('remove_member', { member: id });
  return resultOf(error);
}

export async function handOverHousehold(id: string): Promise<Result> {
  const authed = await getAuthed();
  if (!authed) return { error: 'Not authorized' };
  const { error } = await authed.supabase.rpc('hand_over_household', { member: id });
  return resultOf(error);
}

export async function leaveHousehold(): Promise<Result> {
  const authed = await getAuthed();
  if (!authed) return { error: 'Not authorized' };
  const { error } = await authed.supabase.rpc('leave_household');
  return resultOf(error);
}
