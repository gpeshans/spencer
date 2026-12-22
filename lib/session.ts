import 'server-only';

import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { SupabaseClient, User } from '@supabase/supabase-js';

import { createClient } from '@/lib/supabase/server';
import type { Database, Profile } from '@/types/database';
import type { GroupMember, HouseholdSettings } from '@/types/models';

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
  (Authed & { profile: Profile }) | null
> {
  const authed = await getAuthed();
  if (!authed) return null;
  const { data: profile } = await authed.supabase
    .from('profiles')
    .select('*')
    .eq('id', authed.user.id)
    .single();
  if (!profile) return null;
  return { ...authed, profile };
});

/**
 * getProfile(), plus the user's group (id + name), how it shows amounts and
 * dates, everyone else in it, and whether the user is an admin.
 * Powers the header's profile menu + family list, and the "Split by member"
 * charts on the month/year screens; the group and members are readable under
 * the group-scoped RLS SELECT policies. React-cached like getProfile().
 */
export const getGroupContext = cache(async function getGroupContext(): Promise<
  | (Authed & {
      profile: Profile;
      group: { id: string; name: string };
      household: HouseholdSettings;
      members: GroupMember[];
      isAdmin: boolean;
    })
  | null
> {
  const authed = await getProfile();
  if (!authed) return null;
  const { supabase, profile } = authed;
  const [{ data: group }, { data: members }, { data: isAdmin }] = await Promise.all([
    supabase.from('groups').select('id, name, currency, locale, time_zone').eq('id', profile.group_id).single(),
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
    group: { id: group.id, name: group.name },
    household: { currency: group.currency, locale: group.locale, timeZone: group.time_zone },
    members: members ?? [],
    isAdmin: isAdmin === true,
  };
});

/** getGroupContext() for a page: anyone who isn't a member goes to the login screen. */
export async function requireGroupContext() {
  return (await getGroupContext()) ?? redirect('/login');
}
