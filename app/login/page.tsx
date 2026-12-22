import { Wallet } from 'lucide-react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { GoogleSignInButton } from '@/components/google-sign-in-button';
import { InAppBrowserNotice } from '@/components/in-app-browser-notice';
import { Wordmark } from '@/components/wordmark';
import { inAppBrowser } from '@/lib/in-app-browser';
import { getAuthed, getProfile } from '@/lib/session';

const ERROR_MESSAGES: Record<string, string> = {
  not_allowed: 'This Google account is not on the allow-list for Spencer.',
  auth: 'Sign-in failed. Please try again.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  // Signed in and still a member -> skip the login screen. A session whose
  // access was removed (the allowed_emails table, migration 0010) stays here:
  // its profile is no longer readable, so the app would send it straight back.
  if (await getProfile()) redirect('/');

  const inApp = inAppBrowser((await headers()).get('user-agent') ?? '');
  const { error } = await searchParams;
  const removed = !error && (await getAuthed()) !== null;
  const message = error
    ? (ERROR_MESSAGES[error] ?? 'Something went wrong.')
    : removed
      ? ERROR_MESSAGES.not_allowed
      : null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-10 px-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-brand/10 text-brand">
          <Wallet className="size-8" />
        </div>
        <div className="space-y-1">
          <Wordmark as="h1" className="text-4xl" />
          <p className="text-muted-foreground">Simple family spending tracker</p>
        </div>
      </div>

      {message && (
        <p
          role="alert"
          className="w-full rounded-lg bg-destructive/10 px-4 py-3 text-center text-sm text-destructive"
        >
          {message}
        </p>
      )}

      {inApp && <InAppBrowserNotice {...inApp} />}

      <div className="w-full">
        <GoogleSignInButton />
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Only allow-listed accounts can sign in.
        </p>
      </div>
    </main>
  );
}
