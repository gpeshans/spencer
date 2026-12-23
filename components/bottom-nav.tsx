'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { isCurrentPage, MONTH, type NavPage, YEAR } from '@/components/nav-pages';
import { cn } from '@/lib/utils';

const ADD: NavPage = { href: '/add', label: 'Add', icon: Plus, guide: 'add' };

/** The phone's main pages, in thumb reach. Wide screens have the Sidebar. */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Pages"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md border-t bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75 tablet:hidden"
    >
      <ul className="grid grid-cols-3 pb-[env(safe-area-inset-bottom)]">
        {[ADD, MONTH, YEAR].map((page) => {
          const { href, label, icon: Icon, guide } = page;
          // Phones open on the Add form, which is then at "/".
          const active = isCurrentPage(page, pathname) || (page === ADD && pathname === '/');
          return (
            <li key={href}>
              <Link
                href={href}
                data-guide={guide}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors active:scale-95',
                  active ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                <Icon className="size-6" strokeWidth={active ? 2.5 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
