import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { Coin } from '@/components/coin';
import { DeleteAccountButton } from '@/components/delete-account-button';
import { GoogleSignInButton } from '@/components/google-sign-in-button';
import { InAppBrowserNotice } from '@/components/in-app-browser-notice';
import { Scene } from '@/components/scene';
import { SignOutButton } from '@/components/sign-out-button';
import { BRAND_COLORS, COINS } from '@/lib/brand';
import { inAppBrowser } from '@/lib/in-app-browser';
import { finishSignIn, getAuthed, getProfile, isSignupOpen } from '@/lib/session';

const HEADLINE = 'See where your family’s money goes';

export const metadata: Metadata = { title: { absolute: `Spencer: ${HEADLINE.toLowerCase()}` } };
export const viewport: Viewport = { themeColor: BRAND_COLORS.forest };

/** One for each coin of the logo. */
const REASONS = [
  'Add what you spend in seconds, no bank login needed.',
  'Share one budget with everyone at home.',
  'Ask in your own words, get a report with charts.',
];

const ERROR_MESSAGES: Record<string, string> = {
  not_allowed: 'This Google account hasn’t been invited to Spencer. Ask your family for an invite link, or use another account.',
  auth: 'Sign-in failed. Please try again.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; deleted?: string }>;
}) {
  // Signed in and still a member -> skip the login screen. Someone who signed
  // up but has no household yet goes on to set one up. A session whose access
  // was removed (the allowed_emails table, migration 0010) stays here: its
  // profile is no longer readable, so the app would send it straight back.
  if (await getProfile()) redirect('/');
  const authed = await getAuthed();
  const status = authed && (await finishSignIn(authed));
  if (status === 'member') redirect('/');
  if (status === 'setup') redirect('/welcome');

  const inApp = inAppBrowser((await headers()).get('user-agent') ?? '');
  const signupOpen = await isSignupOpen();
  const { error, deleted } = await searchParams;
  // Still signed in here means refused, or that the database couldn't say.
  const problem = error ?? (authed ? (status === 'refused' ? 'not_allowed' : 'auth') : null);
  const message = problem && (ERROR_MESSAGES[problem] ?? 'Something went wrong.');

  return (
    <Scene title={HEADLINE}>
      <ul className="flex flex-col gap-2.5 leading-snug text-pretty text-muted-foreground">
        {COINS.map((coin, i) => (
          <li key={coin.fill} className="flex items-start gap-3">
            <svg viewBox={`${coin.x - coin.r} ${coin.y - coin.r} ${coin.r * 2} ${coin.r * 2}`} aria-hidden="true" className="-mt-0.5 size-6 shrink-0">
              <Coin coin={coin} />
            </svg>
            {REASONS[i]}
          </li>
        ))}
      </ul>
      {message && (
        <p role="alert" className="rounded-lg bg-[#FFB8A6] px-4 py-3 text-sm font-medium text-sidebar">
          {message}
        </p>
      )}
      {deleted !== undefined && !authed && (
        <p role="status" className="rounded-lg bg-[#C4F7E1] px-4 py-3 text-sm font-medium text-sidebar">
          Your account has been deleted.
        </p>
      )}
      {inApp && <InAppBrowserNotice {...inApp} />}
      <div>
        <GoogleSignInButton isChoosingAccount={problem === 'not_allowed'} />
        <p className="mt-3 text-center text-sm text-pretty text-muted-foreground">
          {signupOpen ? 'New here? Sign in to set up your household.' : 'Only people who have been invited can sign in.'}
        </p>
      </div>
      {authed && status === 'refused' && (
        <div className="flex flex-col items-center text-center">
          <p className="text-xs break-all text-muted-foreground">Signed in as {authed.user.email}</p>
          <div className="flex flex-wrap justify-center">
            <SignOutButton>Sign out</SignOutButton>
            <DeleteAccountButton variant="link">Delete this account</DeleteAccountButton>
          </div>
        </div>
      )}
    </Scene>
  );
}
