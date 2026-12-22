import { cn } from '@/lib/utils';

/** A page's heading. */
export function PageTitle({ className, ...props }: React.ComponentProps<'h1'>) {
  return <h1 className={cn('text-xl font-semibold tracking-tight tablet:text-2xl', className)} {...props} />;
}
