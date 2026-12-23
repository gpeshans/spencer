'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { AddSpendingDialog } from '@/components/add-spending-dialog';
import { Logo } from '@/components/logo';
import { isCurrentPage, MONTH, type NavPage, REPORTS, setupPages, SPENDINGS, YEAR } from '@/components/nav-pages';
import { UserMenu } from '@/components/user-menu';
import { Wordmark } from '@/components/wordmark';
import { cn } from '@/lib/utils';
import type { GroupMember } from '@/types/models';

/** An icon over a short label on the rail, beside the full label in the sidebar. */
const ITEM = cn(
  'flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[11px] font-medium outline-none transition-colors',
  'lg:h-11 lg:flex-row lg:gap-3 lg:px-3 lg:py-0 lg:text-sm',
  'focus-visible:ring-3 focus-visible:ring-sidebar-ring',
);

/**
 * Navigation on wide screens, where phones have the header and the bottom bar.
 * A narrow rail from 600 px, for tablets, unfolded phones and phones on their
 * side, and a full sidebar from 1024 px. It has the colour of the logo's tile,
 * so the coins sit right on it.
 */
export function Sidebar({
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
    <header
      className={cn(
        'sticky top-0 z-40 hidden h-dvh shrink-0 flex-col gap-4 overflow-y-auto overscroll-contain bg-sidebar text-sidebar-foreground tablet:flex',
        '[scrollbar-color:var(--sidebar-border)_transparent] [scrollbar-width:thin]',
        // A phone on its side may have its notch here.
        'w-[calc(5rem+env(safe-area-inset-left))] pl-[env(safe-area-inset-left)] lg:w-[calc(15rem+env(safe-area-inset-left))]',
        'pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(0.5rem+env(safe-area-inset-bottom))]',
      )}
    >
      <Link
        href={MONTH.href}
        aria-label="Spencer home"
        className="mx-2 flex shrink-0 items-center justify-center gap-2 rounded-lg p-1 outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring lg:justify-start"
      >
        <Logo className="size-10" />
        <Wordmark className="hidden text-2xl text-white lg:inline" />
      </Link>

      <div className="px-2 lg:px-3">
        <AddSpendingDialog
          trigger={
            <button
              type="button"
              data-guide="add"
              className={cn(ITEM, 'w-full bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90 lg:justify-center lg:gap-2')}
            >
              <Plus className="size-5" />
              <span className="lg:hidden">Add</span>
              <span className="hidden lg:inline">Add spending</span>
            </button>
          }
        />
      </div>

      <nav aria-label="Pages" className="flex flex-col gap-3 px-2 lg:px-3">
        <NavList pages={[MONTH, YEAR, SPENDINGS, REPORTS]} />
        <hr className="border-sidebar-border" />
        <NavList pages={setupPages({ isOwner, isAdmin })} />
      </nav>

      <div className="mt-auto px-2">
        <UserMenu me={me} groupName={groupName} members={members} isOwner={isOwner} isAdmin={isAdmin} hasTerms={hasTerms} inSidebar />
      </div>
    </header>
  );
}

function NavList({ pages }: { pages: NavPage[] }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-1">
      {pages.map((page) => {
        const { href, label, short, icon: Icon, guide } = page;
        const current = isCurrentPage(page, pathname);
        return (
          <li key={href}>
            <Link
              href={href}
              data-guide={guide}
              aria-current={current ? 'page' : undefined}
              className={cn(ITEM, 'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground', current && 'bg-sidebar-accent text-sidebar-accent-foreground')}
            >
              <Icon className="size-5 shrink-0" />
              <span className="lg:hidden">{short ?? label}</span>
              <span className="hidden lg:inline">{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
