import Link from 'next/link';

import { getOperator } from '@/lib/operator';
import { cn } from '@/lib/utils';

/**
 * The last line of the pages outside the app. `withTerms` adds the way to the
 * terms and the privacy notice, if this copy has them. The sign-in pages do
 * without, because they link to both right above.
 */
export function SiteFooter({ withTerms = false, className }: { withTerms?: boolean; className?: string }) {
  return (
    <footer className={cn('flex flex-wrap items-center gap-x-6 text-xs text-muted-foreground *:py-2', className)}>
      <p className={cn(withTerms && 'basis-full tablet:basis-auto')}>
        © {new Date().getFullYear()} Spencer - The Family AI Finance Buddy
      </p>
      {withTerms && getOperator() && (
        <>
          <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">
            Terms of use
          </Link>
          <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
            Privacy notice
          </Link>
        </>
      )}
    </footer>
  );
}
