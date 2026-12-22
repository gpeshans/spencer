import { NextResponse } from 'next/server';

import { finishSignIn, getProfile } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  // Guard against open-redirects: only allow same-site relative paths.
  const nextParam = searchParams.get('next') ?? '/';
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/';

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

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (await getProfile()) return redirectTo(next);

      const status = await finishSignIn({ supabase });
      if (status === 'member') return redirectTo(next);
      if (status === 'setup') return redirectTo('/welcome');

      // Signed in with Google, but not (or no longer) allowed in: end the session.
      await supabase.auth.signOut();
      return redirectTo(`/login?error=${status === 'refused' ? 'not_allowed' : 'auth'}`);
    }
  }

  // While sign-up is closed, the database refuses to create an account for an
  // address that isn't on the allow-list (handle_new_user), which Supabase Auth reports this way.
  const refused = searchParams.get('error_description')?.startsWith('Database error saving new user');
  return redirectTo(`/login?error=${refused ? 'not_allowed' : 'auth'}`);
}
