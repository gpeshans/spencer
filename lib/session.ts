import 'server-only';

import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { SupabaseClient, User } from '@supabase/supabase-js';

import { createClient } from '@/lib/supabase/server';
import type { Database, Profile, SignInStatus } from '@/types/database';
import type { GroupMember, HouseholdSettings } from '@/types/models';

/** Whoever can read their own profile is in a household. */
type Member = Profile & { group_id: string };
type Authed = { supabase: SupabaseClient<Database>; user: User };

/**
 * The signed-in user and a Supabase client, or null. Being signed in is not
 * enough to use the app: getProfile() says whether they are (still) a member.
 */
export async function getAuthed(): Promise<Authed | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return { supabase, user };
}

/**
 * Like getAuthed(), plus the user's profile (group_id, display_name, ...), for
 * members only: the database hides the profile of anyone who isn't on
 * allowed_emails (migration 0010), so for them this is null. Every Server Action
 * calls this or getGroupContext() — actions are reachable via direct POST, so
 * they must re-verify authorization themselves.
 *
 * React-cached so the (app) layout's auth guard and a page that also needs the
 * group both resolve from one round trip. The cache is per-request, so it can
 * never carry across users.
 */
export const getProfile = cache(async function getProfile(): Promise<
  (Authed & { profile: Member }) | null
> {
  const authed = await getAuthed();
  if (!authed) return null;
  const { data: profile } = await authed.supabase
    .from('profiles')
    .select('*')
    .eq('id', authed.user.id)
    .single();
  if (!profile?.group_id) return null;
  return { ...authed, profile: { ...profile, group_id: profile.group_id } };
});

/**
 * getProfile(), plus the user's group (id + name), how it shows amounts and
 * dates, everyone else in it, and whether the user is its owner or an admin.
 * Powers the header's profile menu + family list, and the "Split by member"
 * charts on the month/year screens; the group and members are readable under
 * the group-scoped RLS SELECT policies. React-cached like getProfile().
 */
export const getGroupContext = cache(async function getGroupContext(): Promise<
  | (Authed & {
      profile: Member;
      group: { id: string; name: string; ownerId: string | null };
      household: HouseholdSettings;
      members: GroupMember[];
      isOwner: boolean;
      isAdmin: boolean;
    })
  | null
> {
  const authed = await getProfile();
  if (!authed) return null;
  const { supabase, profile } = authed;
  const [{ data: group }, { data: members }, { data: isAdmin }] = await Promise.all([
    supabase.from('groups').select('id, name, currency, locale, time_zone, owner_id').eq('id', profile.group_id).single(),
    supabase
      .from('profiles')
      .select('id, display_name, email, avatar_url')
      .eq('group_id', profile.group_id)
      .order('created_at', { ascending: true }),
    supabase.rpc('is_admin'),
  ]);
  if (!group) return null;
  return {
    ...authed,
    group: { id: group.id, name: group.name, ownerId: group.owner_id },
    household: { currency: group.currency, locale: group.locale, timeZone: group.time_zone },
    members: members ?? [],
    isOwner: group.owner_id === profile.id,
    isAdmin: isAdmin === true,
  };
});

/** getGroupContext() for a page: anyone who isn't a member goes to the login screen. */
export async function requireGroupContext() {
  return (await getGroupContext()) ?? redirect('/login');
}

/** Whether the user owns a household with nothing in it yet, so that it still wants setting up. */
export async function isNewOwner(): Promise<boolean> {
  const ctx = await getGroupContext();
  if (!ctx?.isOwner) return false;
  const [spendings, income] = await Promise.all([
    ctx.supabase.from('spendings').select('id').limit(1),
    ctx.supabase.from('income').select('id').limit(1),
  ]);
  return spendings.data?.length === 0 && income.data?.length === 0;
}

/**
 * Where a signed-in account without a readable profile stands (migration 0012):
 * it can set up a household, it's refused, or it has just been added to the
 * household that listed it. Null when the database couldn't say.
 */
export async function finishSignIn({ supabase }: Pick<Authed, 'supabase'>): Promise<SignInStatus | null> {
  const { data, error } = await supabase.rpc('finish_sign_in');
  if (error) console.error('finish_sign_in failed:', error.code, error.message);
  return data;
}

/** Whether anyone may start a household, or only allow-listed people may sign in. */
export async function isSignupOpen(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('signup_open');
  return data === true;
}

/** The household an invite link leads to, or null if the link doesn't work (migration 0013). */
export async function getInvite(token: string): Promise<{ id: string; name: string } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('invite_household', { token });
  // Not "no longer works": that would be a guess.
  if (error) throw new Error(`invite_household failed: ${error.code} ${error.message}`);
  return data[0] ?? null;
}

/** The owner's invite links that nobody has used yet, each with the day it expires. */
export async function getOpenInvites({ locale, timeZone }: HouseholdSettings): Promise<{ id: string; expires: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('open_invites');
  if (error) console.error('open_invites failed:', error.code, error.message);
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone });
  return (data ?? []).map(({ id, expires_at }) => ({ id, expires: day.format(new Date(expires_at)) }));
}
