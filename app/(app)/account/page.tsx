import type { Metadata } from 'next';
import Link from 'next/link';

import { DeleteAccountButton } from '@/components/delete-account-button';
import { DownloadButton } from '@/components/download-button';
import { PageTitle } from '@/components/page-title';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { initialsFrom } from '@/lib/format';
import { memberName } from '@/lib/members';
import { getOperator } from '@/lib/operator';
import { requireGroupContext } from '@/lib/session';

export const metadata: Metadata = { title: 'Account' };

/** Who is signed in, their data as a file, and the way out. The database checks who may delete what. */
export default async function AccountPage() {
  const { profile, group, members, isOwner, isAdmin } = await requireGroupContext();
  const isAlone = members.length === 1;
  const isBlocked = isAdmin || (isOwner && !isAlone);

  return (
    <div className="flex max-w-xl flex-col gap-8 px-4 pt-4 pb-6">
      <PageTitle>Account</PageTitle>

      <div className="flex items-center gap-3">
        <Avatar className="size-12">
          {profile.avatar_url ? <AvatarImage src={profile.avatar_url} alt="" referrerPolicy="no-referrer" /> : null}
          <AvatarFallback>{initialsFrom(profile.display_name, profile.email)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate font-medium">{memberName(profile)}</p>
          {profile.email && <p className="truncate text-sm text-muted-foreground">{profile.email}</p>}
        </div>
      </div>

      <section aria-labelledby="data-title" className="flex flex-col items-start gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="data-title" className="font-medium">
            Your data
          </h2>
          <p className="text-sm text-pretty wrap-anywhere text-muted-foreground">
            All spendings and the monthly income of {group.name}, in one Excel file.
          </p>
        </div>
        <DownloadButton address="/api/export" size="lg" className="h-11 w-full tablet:w-fit tablet:px-4">
          Download spendings and income
        </DownloadButton>
      </section>

      <section aria-labelledby="delete-title" className="flex flex-col items-start gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="delete-title" className="font-medium">
            Delete account
          </h2>
          <p className="text-sm text-pretty wrap-anywhere text-muted-foreground">{textFor({ name: group.name, isAlone, isOwner, isAdmin })}</p>
        </div>
        {isBlocked && !isAdmin && (
          <Link href="/household" className="-my-3 py-3 text-sm font-medium underline underline-offset-4">
            Go to members
          </Link>
        )}
        {!isBlocked && (
          <DeleteAccountButton household={{ name: group.name, isAlone }} size="lg" className="h-11 w-full tablet:w-fit tablet:px-4">
            {isAlone ? 'Delete account and household' : 'Delete account'}
          </DeleteAccountButton>
        )}
      </section>

      {getOperator() && (
        <p className="-my-3 flex flex-wrap gap-x-6 text-sm text-muted-foreground *:py-3 *:underline *:underline-offset-4">
          <Link href="/terms">Terms of use</Link>
          <Link href="/privacy">Privacy notice</Link>
        </p>
      )}
    </div>
  );
}

function textFor({ name, isAlone, isOwner, isAdmin }: { name: string; isAlone: boolean; isOwner: boolean; isAdmin: boolean }): string {
  if (isAdmin) return 'You’re an admin of Spencer, so your account can’t be deleted here.';
  if (isAlone) {
    return `You’re the only one in ${name}, so it’s deleted with your account, with everything in it. If you want to keep your spendings and income, download them first.`;
  }
  if (isOwner) return `You own ${name}, and others are in it. Make someone else its owner first. Then you can delete your account.`;
  return `What you recorded stays in ${name}, under “Former member”. Reports that others have already made may still show your name.`;
}
