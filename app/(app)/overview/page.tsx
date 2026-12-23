import { addMonths, format, isValid, parse, parseISO, startOfMonth, subMonths } from 'date-fns';
import type { Metadata } from 'next';

import { MonthDetails } from '@/components/month-details';
import { PeriodSwitcher } from '@/components/period-switcher';
import { RefreshOnReturn } from '@/components/refresh-on-return';
import { Stat, Stats } from '@/components/stat';
import { getBucketTargets } from '@/lib/categories-data';
import { comparisonLabel } from '@/lib/comparison';
import { currentMonthStartISO, formatMoney, formatMonthTitle } from '@/lib/format';
import { getMonthData } from '@/lib/reports';
import { requireGroupContext } from '@/lib/session';

function parseMonth(m: string | undefined, timeZone: string): Date {
  if (m) {
    const d = parse(m, 'yyyy-MM', new Date());
    if (isValid(d)) return startOfMonth(d);
  }
  return startOfMonth(parseISO(currentMonthStartISO(timeZone)));
}

type Props = { searchParams: Promise<{ m?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { m } = await searchParams;
  const { household } = await requireGroupContext();
  return { title: formatMonthTitle(parseMonth(m, household.timeZone), household.locale) };
}

export default async function OverviewPage({ searchParams }: Props) {
  const { m } = await searchParams;
  // React-cached, so this reuses the layout's round trip.
  const { household, members } = await requireGroupContext();
  const month = parseMonth(m, household.timeZone);
  const [data, targets] = await Promise.all([getMonthData(month, household), getBucketTargets()]);

  const monthKey = format(month, 'yyyy-MM');
  const currentKey = currentMonthStartISO(household.timeZone).slice(0, 7);
  const prevKey = format(subMonths(month, 1), 'yyyy-MM');
  const nextKey = format(addMonths(month, 1), 'yyyy-MM');
  const canGoNext = monthKey < currentKey;

  const remaining = data.incomeTotal - data.spentTotal;

  return (
    <div className="flex flex-col gap-6 px-4 pb-6 pt-4">
      <RefreshOnReturn />
      <PeriodSwitcher
        title={formatMonthTitle(month, household.locale)}
        unit="month"
        previous={`/overview?m=${prevKey}`}
        next={canGoNext ? `/overview?m=${nextKey}` : null}
      />

      <Stats note={data.comparison && comparisonLabel(data.comparison, household)}>
        <Stat label="Income" value={formatMoney(data.incomeTotal, household)} />
        <Stat label="Spent" value={formatMoney(data.spentTotal, household)} />
        <Stat
          label="Left"
          value={formatMoney(remaining, household)}
          tone={remaining >= 0 ? 'positive' : 'negative'}
        />
      </Stats>

      {data.spentTotal === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No spendings this month yet.
        </div>
      ) : (
        <MonthDetails spendings={data.spendings} members={members} income={data.incomeTotal} targets={targets} />
      )}
    </div>
  );
}
