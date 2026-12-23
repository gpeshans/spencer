'use client';

import { Bar, BarChart, type BarShapeProps, CartesianGrid, XAxis, YAxis } from 'recharts';

import { useHousehold } from '@/components/household-provider';
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { useIsWide } from '@/components/use-is-wide';
import { formatMoney, monthNames } from '@/lib/format';

const config = {
  spent: { label: 'Spent', color: 'var(--spent)' },
  income: { label: 'Income', color: 'var(--foreground)' },
} satisfies ChartConfig;

/** What came in and went out each month: a bar for what was spent, and a mark at the height of the income. */
export function YearBars({ data }: { data: { month: number; spent: number; income: number }[] }) {
  const household = useHousehold();
  const names = monthNames(household.locale, 'long');
  const short = monthNames(household.locale, useIsWide() ? 'short' : 'narrow');
  const chartData = data.map(({ month, spent, income }) => ({ month: names[month], spent, income }));
  const hasIncome = data.some(({ income }) => income > 0);

  return (
    <div className="flex flex-col gap-3">
      <ChartContainer config={config} className="aspect-[4/3] w-full tablet:aspect-auto tablet:h-72">
        {/* The income lies over the bar of its month, not beside it. */}
        <BarChart data={chartData} margin={{ left: 0, right: 0, top: 8, bottom: 0 }} barGap="-100%" barCategoryGap="22%">
          <CartesianGrid vertical={false} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={(_, index) => short[index]} />
          <AmountAxis />
          <ChartTooltip
            content={
              <ChartTooltipContent
                formatter={(value, name) => (
                  <div className="flex w-full items-center justify-between gap-3">
                    <span className="text-muted-foreground">{config[name as keyof typeof config].label}</span>
                    <span className="font-medium tabular-nums text-foreground">{formatMoney(Number(value), household)}</span>
                  </div>
                )}
              />
            }
          />
          <Bar dataKey="spent" fill="var(--color-spent)" radius={4} />
          {hasIncome && <Bar dataKey="income" fill="var(--color-income)" shape={IncomeMark} isAnimationActive={false} />}
        </BarChart>
      </ChartContainer>
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[2px]" style={{ background: config.spent.color }} />
          Spent
        </span>
        {hasIncome && (
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded-full bg-foreground/80" />
            Income
          </span>
        )}
      </div>
    </div>
  );
}

/** The scale of amounts, short enough for a phone: "4K". */
export function AmountAxis() {
  const { locale } = useHousehold();
  const { format } = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 2 });
  return <YAxis width="auto" tickLine={false} axisLine={false} tickMargin={4} tickCount={4} tickFormatter={(value: number) => format(value)} />;
}

/** Has an edge in the colour of the page, to be seen on a bar as well. */
function IncomeMark({ x, y, width, value }: BarShapeProps) {
  if (!value) return null;
  return (
    <rect
      x={Number(x)}
      y={Number(y) - 1}
      width={Number(width)}
      height={2}
      rx={1}
      className="fill-foreground/80 stroke-background stroke-[3px] [paint-order:stroke]"
    />
  );
}
