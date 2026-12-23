'use client';

import { Label, Pie, PieChart } from 'recharts';

import { useHousehold } from '@/components/household-provider';
import { MemberLegend } from '@/components/member-legend';
import type { OnPick } from '@/components/pick-row';
import { RING, RingLabel } from '@/components/ring';
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { formatMoney } from '@/lib/format';
import { buildMemberSeries } from '@/lib/members';
import type { AuthoredSpending, GroupMember, MemberTotal } from '@/types/models';

/**
 * Month view: who the month's spend went through. A donut for the split at a
 * glance with the month's total in the middle, then the legend, which carries
 * the actual numbers and can be picked from. On wide screens, where the
 * categories have their donut beside it, the split is one bar.
 */
export function MemberSplit({
  data,
  members,
  total,
  spendings,
  picked,
  onPick,
}: {
  data: MemberTotal[];
  members: GroupMember[];
  total: number;
  spendings: AuthoredSpending[];
  picked: string | null;
  onPick: OnPick;
}) {
  const household = useHousehold();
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
      <div aria-hidden className="mb-1 hidden h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted wide:flex">
        {series
          .filter((m) => m.total > 0)
          .map((m) => (
            <span
              key={m.key}
              className="transition-opacity"
              style={{ width: `${m.pct}%`, background: m.color, opacity: picked === null || picked === m.userId ? 1 : 0.25 }}
            />
          ))}
      </div>
      <div className="flex flex-col gap-2 @lg:flex-row @lg:items-start @lg:gap-6">
        <ChartContainer config={config} className="mx-auto aspect-square w-full max-w-[240px] shrink-0 @lg:max-w-[220px] wide:hidden">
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
              {...RING}
            >
              <Label content={({ viewBox }) => <RingLabel viewBox={viewBox} amount={formatMoney(total, household)} />} />
            </Pie>
          </PieChart>
        </ChartContainer>

        {/* Centred beside the ring, until an open member makes it the taller of the two. */}
        <div className="min-w-0 flex-1 @lg:self-center">
          <MemberLegend series={series} spendings={spendings} picked={picked} onPick={onPick} />
        </div>
      </div>
    </div>
  );
}
