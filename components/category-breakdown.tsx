'use client';

import { useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import { formatMoney } from '@/lib/format';
import type { CategoryTotal } from '@/types/models';

/** Text-first category breakdown: color swatch + label + % + amount. */
export function CategoryBreakdown({ data, total }: { data: CategoryTotal[]; total: number }) {
  const resolve = useExpenseResolver();
  const household = useHousehold();
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] gap-x-3">
      {data.map((c) => {
        const cat = resolve(c.category);
        const pct = total > 0 ? Math.round((c.total / total) * 100) : 0;
        return (
          <div key={c.category} className="col-span-full grid grid-cols-subgrid items-center py-1.5">
            <span className="size-3 rounded-[3px]" style={{ background: cat.color }} />
            <span className="truncate text-sm">{cat.label}</span>
            <span className="text-right text-sm tabular-nums text-muted-foreground">{pct}%</span>
            <span className="whitespace-nowrap text-right text-sm font-medium tabular-nums">
              {formatMoney(c.total, household)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
