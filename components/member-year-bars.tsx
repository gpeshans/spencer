'use client';

import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';

import { useHousehold } from '@/components/household-provider';
import { MemberLegend } from '@/components/member-legend';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { useIsWide } from '@/components/use-is-wide';
import { AmountAxis } from '@/components/year-bars';
import { formatMoney, monthNames } from '@/lib/format';
import { buildMemberSeries } from '@/lib/members';
import type { GroupMember, MemberTotal } from '@/types/models';

/**
 * Year view: what was spent in each of the twelve months, split by who recorded
 * it, with the names and totals beside it where there is room. One Bar per member sharing a stackId; the segments are keyed
 * by slot (`m0`, `m1`, …) because ChartStyle interpolates the key straight into
 * a `--color-<key>` custom property and member UUIDs aren't valid there.
 */
export function MemberYearBars({
  byMonth,
  data,
  members,
}: {
  byMonth: { month: number; byMember: Record<string, number> }[];
  data: MemberTotal[];
  members: GroupMember[];
}) {
  const household = useHousehold();
  const series = buildMemberSeries(members, data);
  const names = monthNames(household.locale, 'long');
  const short = monthNames(household.locale, useIsWide() ? 'short' : 'narrow');

  const chartData = byMonth.map((m) => ({
    month: names[m.month],
    ...Object.fromEntries(series.map((s) => [s.key, m.byMember[s.userId] ?? 0])),
  }));

  const config: ChartConfig = Object.fromEntries(
    series.map((s) => [s.key, { label: s.name, color: s.color }]),
  );

  return (
    <div className="flex flex-col gap-2 wide:grid wide:grid-cols-[3fr_2fr] wide:gap-x-12">
      <ChartContainer config={config} className="aspect-[4/3] w-full tablet:aspect-auto tablet:h-72">
        <BarChart data={chartData} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            tickFormatter={(_, index) => short[index]}
          />
          <AmountAxis />
          <ChartTooltip
            content={<ChartTooltipContent formatter={(value) => formatMoney(Number(value), household)} />}
          />
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              stackId="spent"
              fill={`var(--color-${s.key})`}
              // 2px of surface between segments so the stack reads as parts,
              // and a rounded cap on the topmost one only.
              stroke="var(--color-background)"
              strokeWidth={2}
              radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
            />
          ))}
        </BarChart>
      </ChartContainer>

      <MemberLegend series={series} />
    </div>
  );
}
