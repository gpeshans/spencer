'use client';

import { Label, Pie, PieChart } from 'recharts';

import { useHousehold } from '@/components/household-provider';
import { MemberLegend } from '@/components/member-legend';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { formatMoney } from '@/lib/format';
import { buildMemberSeries } from '@/lib/members';
import { cn } from '@/lib/utils';
import type { AuthoredSpending, GroupMember, MemberTotal } from '@/types/models';

/**
 * Month view: who the month's spend went through. A donut for the split at a
 * glance with the month's total in the middle, then the legend, which carries
 * the actual numbers and the drill-down.
 */
export function MemberSplit({
  data,
  members,
  total,
  spendings,
}: {
  data: MemberTotal[];
  members: GroupMember[];
  total: number;
  spendings: AuthoredSpending[];
}) {
  const household = useHousehold();
  // A long amount (120.000,00 MKD) would run into the ring at full size.
  const label = formatMoney(total, household);
  const series = buildMemberSeries(members, data);
  // A zero slice renders as nothing but still claims a paddingAngle gap.
  // Slices are keyed by slot, not by display name: ChartStyle interpolates the
  // config key into a `--color-<key>` custom property, and a name with a space
  // in it would emit an invalid declaration.
  const chartData = series
    .filter((m) => m.total > 0)
    .map((m) => ({ member: m.key, value: m.total, fill: m.color }));

  const config: ChartConfig = Object.fromEntries(
    series.map((m) => [m.key, { label: m.name, color: m.color }]),
  );
  const nameByKey = new Map(series.map((m) => [m.key, m.name]));

  return (
    <div className="@container">
      <div className="flex flex-col gap-2 @lg:flex-row @lg:items-start @lg:gap-6">
        <ChartContainer config={config} className="mx-auto aspect-square w-full max-w-[240px] shrink-0 @lg:max-w-[220px]">
          <PieChart>
            <ChartTooltip
              content={
                <ChartTooltipContent
                  nameKey="member"
                  hideLabel
                  formatter={(value, name) => (
                    <div className="flex w-full items-center justify-between gap-3">
                      <span className="text-muted-foreground">
                        {nameByKey.get(String(name)) ?? String(name)}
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
              nameKey="member"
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

        {/* Centred beside the ring, until an open member makes it the taller of the two. */}
        <div className="min-w-0 flex-1 @lg:self-center">
          <MemberLegend series={series} spendings={spendings} />
        </div>
      </div>
    </div>
  );
}
