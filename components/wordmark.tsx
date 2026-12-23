import { cn } from '@/lib/utils';

/**
 * The name "Spencer" in the display face (Bricolage Grotesque) and the brand
 * colour. The coin family beside it is `Logo`. Size comes from `className`
 * (defaults to `text-xl`), and so does white, for on the logo's green.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'font-display text-xl font-bold tracking-[-0.035em] text-brand',
        className,
      )}
    >
      Spencer
    </span>
  );
}
