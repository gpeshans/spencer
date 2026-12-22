import { cn } from '@/lib/utils';

/**
 * The name "Spencer" in the display face (Bricolage Grotesque) and the brand
 * colour. The coin family beside it is `Logo`. Shared by the app top bar and the login
 * hero so the mark stays identical everywhere. Size comes from `className`
 * (defaults to `text-xl`).
 */
export function Wordmark({
  as: Tag = 'span',
  className,
}: {
  as?: 'span' | 'h1';
  className?: string;
}) {
  return (
    <Tag
      className={cn(
        'font-[family-name:var(--font-brand)] text-xl font-bold tracking-[-0.035em] text-brand',
        className,
      )}
    >
      Spencer
    </Tag>
  );
}
