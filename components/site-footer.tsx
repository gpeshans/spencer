import Link from 'next/link';

import { getOperator } from '@/lib/operator';
import { cn } from '@/lib/utils';

const PAGES = [
  { href: '/terms', label: 'Terms of use' },
  { href: '/privacy', label: 'Privacy notice' },
  { href: '/contact', label: 'Contact' },
];

/**
 * Whose Spencer this is and how to reach them, below the pages outside the app.
 * Nothing if this copy doesn't say who runs it. `onlyContact` is for the sign-in
 * pages, which already link to the other two.
 */
export function SiteFooter({ onlyContact = false, className }: { onlyContact?: boolean; className?: string }) {
  const operator = getOperator();
  if (!operator) return null;
  return (
    <footer className={cn('flex flex-wrap items-center gap-x-6 text-xs text-muted-foreground *:py-2', className)}>
      <p className={cn(!onlyContact && 'basis-full tablet:basis-auto')}>
        © {new Date().getFullYear()} {operator.name}
      </p>
      {PAGES.filter(({ href }) => !onlyContact || href === '/contact').map(({ href, label }) => (
        <Link key={href} href={href} className="underline underline-offset-2 hover:text-foreground">
          {label}
        </Link>
      ))}
    </footer>
  );
}
