import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AcceptInvite } from '@/components/accept-invite';
import { GoogleSignInButton } from '@/components/google-sign-in-button';
import { InAppBrowserNotice } from '@/components/in-app-browser-notice';
import { SignOutButton } from '@/components/sign-out-button';
import { Wordmark } from '@/components/wordmark';
import { invitePath } from '@/lib/after-sign-in';
import { inAppBrowser } from '@/lib/in-app-browser';
import { getAuthed, getGroupContext, getInvite } from '@/lib/session';

export const metadata: Metadata = { title: 'Invite', robots: { index: false }, referrer: 'no-referrer' };

/** Where an invite link leads: sign in, then choose to join. Opening it changes nothing. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await getInvite(token);

  if (!invite) {
    return (
      <Screen title="This invite link no longer works">
        <p className="text-muted-foreground">
          It was used, cancelled or has expired. Ask the person who sent it for a new one.
        </p>
        <Link href="/" className="-my-2 w-fit py-2 font-medium underline underline-offset-4">
          Go to Spencer
        </Link>
      </Screen>
    );
  }

  const member = await getGroupContext();
  if (member?.group.id === invite.id) redirect('/');
  if (member) {
    return (
      <Screen title={`You're invited to join ${invite.name}`}>
        <p className="text-muted-foreground">
          You already belong to {member.group.name}, and you can be in one household at a time. To join {invite.name}, leave{' '}
          {member.group.name} first.
        </p>
        <Link href="/household" className="-my-2 w-fit py-2 font-medium underline underline-offset-4">
          Go to your household
        </Link>
      </Screen>
    );
  }

  const authed = await getAuthed();
  const path = invitePath(token);
  const about = (
    <p className="text-muted-foreground">
      Members share one record of spendings, income and budget, and everyone sees and can change all of it.
    </p>
  );
  if (authed) {
    return (
      <Screen title={`Join ${invite.name}`}>
        {about}
        <AcceptInvite token={token} household={invite.name} />
        <div className="flex flex-col items-center text-center">
          <p className="text-xs break-all text-muted-foreground">Signed in as {authed.user.email}</p>
          <SignOutButton to={path}>Use another account</SignOutButton>
        </div>
      </Screen>
    );
  }

  const inApp = inAppBrowser((await headers()).get('user-agent') ?? '');
  return (
    <Screen title={`You're invited to join ${invite.name}`}>
      {about}
      {inApp && <InAppBrowserNotice {...inApp} path={path} />}
      <GoogleSignInButton next={path} />
    </Screen>
  );
}

function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-8 px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(2.5rem+env(safe-area-inset-top))]">
      <Wordmark className="text-2xl" />
      <div className="flex flex-col gap-5">
        <h1 className="text-xl font-semibold tracking-tight break-words">{title}</h1>
        {children}
      </div>
    </main>
  );
}
