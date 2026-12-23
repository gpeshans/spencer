'use client';

import { Label, Pie, PieChart } from 'recharts';

import { useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import type { OnPick } from '@/components/pick-row';
import { RING, RingLabel } from '@/components/ring';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { formatMoney } from '@/lib/format';
import type { CategoryTotal } from '@/types/models';

export function CategoryPie({
  data,
  total,
  picked = null,
  onPick,
}: {
  data: CategoryTotal[];
  total: number;
  /** Stands out, with its amount in the middle. */
  picked?: string | null;
  /** Makes the slices ones to pick from, as a shortcut: the breakdown beside them does the same, and with a keyboard too. */
  onPick?: OnPick;
}) {
  const resolve = useExpenseResolver();
  const household = useHousehold();
  const pickedTotal = data.find((d) => d.category === picked)?.total;

  const chartData = data.map((d) => ({
    category: d.category,
    value: d.total,
    fill: resolve(d.category).color,
    fillOpacity: pickedTotal === undefined || d.category === picked ? 1 : 0.25,
  }));

  // Slot keys (c0, c1, …) rather than the raw category string: ChartConfig keys
  // reach ChartStyle's injected CSS, and a category is user-writable. The pie
  // colours each slice from chartData.fill, so these keys are only labels here.
  const config: ChartConfig = Object.fromEntries(
    data.map((d, index) => {
      const cat = resolve(d.category);
      return [`c${index}`, { label: cat.label, color: cat.color }];
    }),
  );

  return (
    <ChartContainer config={config} className="mx-auto aspect-square w-full max-w-[260px] shrink-0 @lg:max-w-[220px]">
      <PieChart>
        <ChartTooltip
          content={
            <ChartTooltipContent
              nameKey="category"
              hideLabel
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="text-muted-foreground">
                    {resolve(String(name)).label}
                  </span>
                  <span className="font-medium tabular-nums text-foreground">
                    {formatMoney(Number(value), household)}
                  </span>
                </div>
              )}
            />
          }
        />
        <Pie
          data={chartData}
          dataKey="value"
          nameKey="category"
          {...RING}
          className={onPick && 'cursor-pointer'}
          onClick={onPick && ((_, index, event) => onPick(data[index].category, event.currentTarget))}
        >
          <Label content={({ viewBox }) => <RingLabel viewBox={viewBox} amount={formatMoney(pickedTotal ?? total, household)} />} />
        </Pie>
      </PieChart>
    </ChartContainer>
  );
}
