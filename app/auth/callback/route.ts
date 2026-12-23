import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

import { AFTER_SIGN_IN_COOKIE, isInvitePath } from '@/lib/after-sign-in';
import { finishSignIn, getProfile, isNewOwner } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  // Guard against open-redirects: only allow same-site relative paths.
  const nextParam = searchParams.get('next') ?? '/';
  const page = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/';

  // Someone who opened an invite link goes back to it, with or without a household.
  const cookieStore = await cookies();
  const remembered = cookieStore.get(AFTER_SIGN_IN_COOKIE)?.value;
  const invite = isInvitePath(remembered) ? remembered : null;
  if (remembered) cookieStore.delete(AFTER_SIGN_IN_COOKIE);
  const next = invite ?? page;

  // On Vercel the request host is behind a proxy — prefer x-forwarded-host.
  const forwardedHost = request.headers.get('x-forwarded-host');
  const isLocal = process.env.NODE_ENV === 'development';
  // Prefer the configured canonical site URL in production so a spoofed
  // X-Forwarded-Host header can't redirect the just-authenticated user offsite.
  const configuredSite = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '');
  const base = isLocal
    ? origin
    : (configuredSite ?? (forwardedHost ? `https://${forwardedHost}` : origin));
  const redirectTo = (path: string) => NextResponse.redirect(`${base}${path}`);
  // Whoever is first in a household that an admin made still has it to set up.
  const letIn = async () => redirectTo(next === '/' && (await isNewOwner()) ? '/welcome' : next);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (await getProfile()) return letIn();

      const status = await finishSignIn({ supabase });
      if (status === 'member') return letIn();
      // An invite is what lets in someone who may not start a household.
      if (status && invite) return redirectTo(invite);
      if (status === 'setup') return redirectTo('/welcome');
      // No longer in a household, and may not start one. They stay signed in, so
      // that the login page can still let them delete the account they have.
      if (status === 'refused') return redirectTo('/login?error=not_allowed');

      // The database couldn't say: end the session, so that they start afresh.
      await supabase.auth.signOut();
      return redirectTo('/login?error=auth');
    }
  }

  // While sign-up is closed, the database refuses to create an account for an
  // address that isn't on the allow-list (handle_new_user), which Supabase Auth reports this way.
  const refused = searchParams.get('error_description')?.startsWith('Database error saving new user');
  return redirectTo(`/login?error=${refused ? 'not_allowed' : 'auth'}`);
}
