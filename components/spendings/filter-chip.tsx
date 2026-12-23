import { X } from 'lucide-react';

import { cn } from '@/lib/utils';

/** A filter in use. Pressing it takes the filter away. */
export function FilterChip({ label, onRemove, className }: { label: string; onRemove: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={`Remove filter: ${label}`}
      onClick={onRemove}
      className={cn(
        'flex max-w-full items-center gap-1.5 rounded-full bg-muted pr-2.5 pl-3.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      <span className="truncate">{label}</span>
      <X className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}
