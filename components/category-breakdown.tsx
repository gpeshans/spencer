'use client';

import { useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import type { OnPick } from '@/components/pick-row';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CategoryTotal } from '@/types/models';

const ROW = 'col-span-full grid grid-cols-subgrid items-center py-1.5';

/** Text-first category breakdown: color swatch + label + % + amount. */
export function CategoryBreakdown({
  data,
  total,
  picked = null,
  onPick,
}: {
  data: CategoryTotal[];
  total: number;
  picked?: string | null;
  /** Makes the rows ones to pick from. */
  onPick?: OnPick;
}) {
  const resolve = useExpenseResolver();
  const household = useHousehold();
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] gap-x-3">
      {data.map(({ category, total: amount }) => {
        const { label, color } = resolve(category);
        const share = total > 0 ? Math.round((amount / total) * 100) : 0;
        const row = (
          <>
            <span className="size-3 rounded-[3px]" style={{ background: color }} />
            <span className="truncate text-sm">{label}</span>
            <span className="text-right text-sm tabular-nums text-muted-foreground">{share}%</span>
            <span className="whitespace-nowrap text-right text-sm font-medium tabular-nums">{formatMoney(amount, household)}</span>
          </>
        );
        return onPick ? (
          <button
            key={category}
            type="button"
            aria-pressed={picked === category}
            onClick={(event) => onPick(category, event.currentTarget)}
            className={cn(ROW, '-mx-2 rounded-lg px-2 text-left transition outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-muted pointer-coarse:py-2.5')}
          >
            {row}
          </button>
        ) : (
          <div key={category} className={ROW}>
            {row}
          </div>
        );
      })}
    </div>
  );
}
