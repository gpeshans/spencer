import { cn } from '@/lib/utils';

/** The totals that a page starts with, side by side. */
export function Stats({
  note,
  children,
}: {
  /** How the second of them, what was spent, compares. */
  note?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-3 gap-x-2 gap-y-2 rounded-2xl border p-4 text-center tablet:gap-x-4 tablet:gap-y-1 tablet:px-5 tablet:text-left">
      {children}
      {/* Below all three on a phone, where one column is too narrow for it. */}
      {note && <p className="col-span-3 text-xs text-balance text-muted-foreground tablet:col-span-2 tablet:col-start-2 tablet:text-sm">{note}</p>}
    </div>
  );
}

export function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'positive' | 'negative';
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground tablet:text-sm">{label}</p>
      <p
        className={cn(
          'mt-0.5 text-sm font-semibold leading-tight tabular-nums tablet:text-xl wide:text-2xl wide:tracking-tight',
          tone === 'positive' && 'text-green-700 dark:text-green-400',
          tone === 'negative' && 'text-red-600 dark:text-red-400',
        )}
      >
        {/* A long amount may wrap before its currency instead of running into the next one. */}
        {value.replace(/\u00a0/g, ' ')}
      </p>
    </div>
  );
}
