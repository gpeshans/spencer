import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AcceptInvite } from '@/components/accept-invite';
import { GoogleSignInButton } from '@/components/google-sign-in-button';
import { InAppBrowserNotice } from '@/components/in-app-browser-notice';
import { Scene } from '@/components/scene';
import { SignOutButton } from '@/components/sign-out-button';
import { invitePath } from '@/lib/after-sign-in';
import { BRAND_COLORS } from '@/lib/brand';
import { inAppBrowser } from '@/lib/in-app-browser';
import { getAuthed, getGroupContext, getInvite } from '@/lib/session';

export const metadata: Metadata = { title: { absolute: 'You’re invited to Spencer' }, robots: { index: false }, referrer: 'no-referrer' };
export const viewport: Viewport = { themeColor: BRAND_COLORS.forest };

/** Where an invite link leads: sign in, then choose to join. Opening it changes nothing. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await getInvite(token);

  if (!invite) {
    return (
      <Scene title="This invite link no longer works">
        <p className="text-muted-foreground">
          It was used, cancelled or has expired. Ask the person who sent it for a new one.
        </p>
        <Link href="/" className="-my-2 w-fit py-2 font-medium underline underline-offset-4">
          Go to Spencer
        </Link>
      </Scene>
    );
  }

  const member = await getGroupContext();
  if (member?.group.id === invite.id) redirect('/');
  if (member) {
    const { group, members, isAdmin } = member;
    return (
      <Scene title={`You’re invited to join ${invite.name}`}>
        <p className="text-muted-foreground">
          You already belong to {group.name}, and you can be in one household at a time.
          {/* An admin has to stay in theirs. */}
          {!isAdmin &&
            ` To join ${invite.name}, ${members.length === 1 ? 'delete' : 'leave'} ${group.name} first. Then open this link again.`}
        </p>
        <Link href="/household" className="-my-2 w-fit py-2 font-medium underline underline-offset-4">
          Go to your household
        </Link>
      </Scene>
    );
  }

  const authed = await getAuthed();
  const path = invitePath(token);
  const about = (
    <p className="text-muted-foreground">
      Spencer keeps track of what a household spends. Members share one record of spendings, income and budget, and everyone sees and
      can change all of it.
    </p>
  );
  if (authed) {
    return (
      <Scene title={`Join ${invite.name}`}>
        {about}
        <AcceptInvite token={token} household={invite.name} />
        <div className="flex flex-col items-center text-center">
          <p className="text-xs break-all text-muted-foreground">Signed in as {authed.user.email}</p>
          <SignOutButton to={path}>Use another account</SignOutButton>
        </div>
      </Scene>
    );
  }

  const inApp = inAppBrowser((await headers()).get('user-agent') ?? '');
  return (
    <Scene title={`You’re invited to join ${invite.name}`}>
      {about}
      {inApp && <InAppBrowserNotice {...inApp} path={path} />}
      <GoogleSignInButton next={path} isChoosingAccount />
    </Scene>
  );
}
