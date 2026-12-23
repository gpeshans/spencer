'use client';

import { useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import { formatDay, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

export function SpendingRow({
  category,
  description,
  amount,
  authorName,
  day,
  dimmed,
  trailing,
}: {
  category: string;
  description: string;
  amount: number;
  authorName: string;
  /** Where the rows aren't grouped by day. */
  day?: string;
  dimmed?: boolean;
  trailing?: React.ReactNode;
}) {
  const cat = useExpenseResolver()(category);
  const household = useHousehold();
  const Icon = cat.icon;
  const money = formatMoney(amount, household);

  return (
    <div className={cn('@container/row flex items-center gap-3 py-2.5', dimmed && 'opacity-50')}>
      <div
        className="flex size-10 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: `${cat.color}1a`, color: cat.color }}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-medium wrap-anywhere">{description || cat.label}</p>
        {day && (
          // Browsers and the server don't always abbreviate a month the same way.
          <p className="text-xs text-muted-foreground" suppressHydrationWarning>
            {formatDay(day, household.locale)}
          </p>
        )}
        <p className="truncate text-xs text-muted-foreground">
          {cat.label} · {authorName}
        </p>
      </div>
      {/* The buttons go under the amount where the text would have too little room beside both. */}
      <div className={cn('flex flex-col items-end', money.length > 10 ? '@md/row:flex-row @md/row:items-center' : '@xs/row:flex-row @xs/row:items-center')}>
        <span className="font-medium whitespace-nowrap tabular-nums">{money}</span>
        {trailing}
      </div>
    </div>
  );
}
