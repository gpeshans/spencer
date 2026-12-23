import { cn } from '@/lib/utils';

/** A page's heading, in the typeface of the name. */
export function PageTitle({ className, ...props }: React.ComponentProps<'h1'>) {
  return <h1 className={cn('font-display text-[1.375rem] font-bold tracking-[-0.02em] tablet:text-[1.75rem]', className)} {...props} />;
}
