import Link from 'next/link';

import { Logo } from '@/components/logo';
import { UserMenu } from '@/components/user-menu';
import { Wordmark } from '@/components/wordmark';
import type { GroupMember } from '@/types/models';

/**
 * The phone's slim sticky top bar: the logo and wordmark on the left, the profile
 * menu on the right. Owns the top safe-area inset (the notch), so pages below it
 * only manage their own vertical rhythm. Wide screens have the Sidebar, and like
 * there, the coins sit right on the colour of their tile.
 */
export function AppHeader({
  me,
  groupName,
  members,
  isOwner,
  isAdmin,
  hasTerms,
}: {
  me: GroupMember;
  groupName: string;
  members: GroupMember[];
  isOwner: boolean;
  isAdmin: boolean;
  hasTerms: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 bg-sidebar pt-[env(safe-area-inset-top)] tablet:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <Link
          href="/"
          aria-label="Spencer home"
          className="flex items-center gap-2 rounded-md py-1.5 outline-none transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-sidebar-ring"
        >
          <Logo className="size-7" />
          <Wordmark className="text-white" />
        </Link>
        <UserMenu me={me} groupName={groupName} members={members} isOwner={isOwner} isAdmin={isAdmin} hasTerms={hasTerms} />
      </div>
    </header>
  );
}
