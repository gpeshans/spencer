import { cn } from '@/lib/utils';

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
          'mt-0.5 text-sm font-semibold leading-tight tabular-nums tablet:text-xl',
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
