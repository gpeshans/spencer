import Link from 'next/link';

import { getOperator } from '@/lib/operator';
import { cn } from '@/lib/utils';

/** Under a sign-in button: what signing in agrees to. Nothing if this copy has no terms. */
export function AcceptTerms({ className }: { className?: string }) {
  if (!getOperator()) return null;
  return (
    <p className={cn('text-center text-xs text-balance text-muted-foreground', className)}>
      By continuing, you accept the{' '}
      <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">
        Terms of use
      </Link>
      . The{' '}
      <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
        Privacy notice
      </Link>{' '}
      explains how your data is used.
    </p>
  );
}
