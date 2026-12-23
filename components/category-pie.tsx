'use client';

import { Label, Pie, PieChart } from 'recharts';

import { useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CategoryTotal } from '@/types/models';

export function CategoryPie({ data, total }: { data: CategoryTotal[]; total: number }) {
  const resolve = useExpenseResolver();
  const household = useHousehold();
  // A long amount (120.000,00 MKD) would run into the ring at full size.
  const label = formatMoney(total, household);

  const chartData = data.map((d) => ({
    category: d.category,
    value: d.total,
    fill: resolve(d.category).color,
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
          innerRadius="56%"
          outerRadius="88%"
          paddingAngle={2}
          strokeWidth={2}
        >
          <Label
            content={({ viewBox }) => {
              if (!viewBox || !('cx' in viewBox) || !('cy' in viewBox)) return null;
              const cx = Number(viewBox.cx);
              const cy = Number(viewBox.cy);
              return (
                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
                  <tspan x={cx} y={cy - 6} className={cn('fill-foreground font-semibold', label.length > 12 ? 'text-sm' : 'text-lg')}>
                    {label}
                  </tspan>
                  <tspan x={cx} y={cy + 14} className="fill-muted-foreground text-xs">
                    spent
                  </tspan>
                </text>
              );
            }}
          />
        </Pie>
      </PieChart>
    </ChartContainer>
  );
}
