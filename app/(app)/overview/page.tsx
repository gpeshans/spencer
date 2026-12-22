import { addMonths, format, isValid, parse, parseISO, startOfMonth, subMonths } from 'date-fns';
import type { Metadata } from 'next';

import { BucketGoals } from '@/components/bucket-goals';
import { CategoryBreakdown } from '@/components/category-breakdown';
import { CategoryPie } from '@/components/category-pie';
import { MemberSplit } from '@/components/member-split';
import { PeriodSwitcher } from '@/components/period-switcher';
import { RefreshOnReturn } from '@/components/refresh-on-return';
import { SpendingDayList } from '@/components/spending-day-list';
import { Stat } from '@/components/stat';
import { getBucketTargets } from '@/lib/categories-data';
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
  const [data, targets] = await Promise.all([getMonthData(month), getBucketTargets()]);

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

      {/* Summary */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border p-4 text-center">
        <Stat label="Income" value={formatMoney(data.incomeTotal, household)} />
        <Stat label="Spent" value={formatMoney(data.spentTotal, household)} />
        <Stat
          label="Left"
          value={formatMoney(remaining, household)}
          tone={remaining >= 0 ? 'positive' : 'negative'}
        />
      </div>

      {data.spentTotal === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No spendings this month yet.
        </div>
      ) : (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-12">
          <div className="flex min-w-0 flex-col gap-6 tablet:gap-8">
            <section>
              <h2 className="mb-3 text-sm font-medium text-muted-foreground">Buckets vs. goals</h2>
              <BucketGoals
                data={data.byBucket}
                income={data.incomeTotal}
                targets={targets}
                spendings={data.spendings}
              />
            </section>
            {/* Side by side where this column has the room. */}
            <div className="@container">
              <div className="flex flex-col gap-6 @lg:flex-row @lg:items-center">
                <CategoryPie data={data.byCategory} total={data.spentTotal} />
                <div className="min-w-0 flex-1">
                  <CategoryBreakdown data={data.byCategory} total={data.spentTotal} />
                </div>
              </div>
            </div>
            <section>
              <h2 className="mb-3 text-sm font-medium text-muted-foreground">Split by member</h2>
              <MemberSplit
                data={data.byMember}
                members={members}
                total={data.spentTotal}
                spendings={data.spendings}
              />
            </section>
          </div>
          <div className="min-w-0">
            <h2 className="mb-2 text-sm font-medium text-muted-foreground">All spendings</h2>
            <SpendingDayList spendings={data.spendings} household={household} />
          </div>
        </div>
      )}
    </div>
  );
}
