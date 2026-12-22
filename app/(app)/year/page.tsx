import { isValid, parse, parseISO, startOfYear } from 'date-fns';
import type { Metadata } from 'next';

import { BucketGoals } from '@/components/bucket-goals';
import { CategoryBreakdown } from '@/components/category-breakdown';
import { MemberYearBars } from '@/components/member-year-bars';
import { PeriodSwitcher } from '@/components/period-switcher';
import { RefreshOnReturn } from '@/components/refresh-on-return';
import { Stat } from '@/components/stat';
import { YearBars } from '@/components/year-bars';
import { getBucketTargets } from '@/lib/categories-data';
import { formatMoney, todayISO } from '@/lib/format';
import { getYearData } from '@/lib/reports';
import { requireGroupContext } from '@/lib/session';

function parseYear(y: string | undefined, timeZone: string): Date {
  if (y && /^\d{4}$/.test(y)) {
    const d = parse(y, 'yyyy', new Date());
    if (isValid(d)) return startOfYear(d);
  }
  return startOfYear(parseISO(todayISO(timeZone)));
}

type Props = { searchParams: Promise<{ y?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { y } = await searchParams;
  const { household } = await requireGroupContext();
  return { title: String(parseYear(y, household.timeZone).getFullYear()) };
}

export default async function YearPage({ searchParams }: Props) {
  const { y } = await searchParams;
  // React-cached, so this reuses the layout's round trip.
  const { household, members } = await requireGroupContext();
  const year = parseYear(y, household.timeZone);
  const [data, targets] = await Promise.all([getYearData(year, household.timeZone), getBucketTargets()]);

  const yearNum = year.getFullYear();
  const currentYear = Number(todayISO(household.timeZone).slice(0, 4));
  const canGoNext = yearNum < currentYear;
  const saved = data.incomeTotal - data.spentTotal;

  return (
    <div className="flex flex-col gap-6 px-4 pb-6 pt-4">
      <RefreshOnReturn />
      <PeriodSwitcher
        title={String(yearNum)}
        unit="year"
        previous={`/year?y=${yearNum - 1}`}
        next={canGoNext ? `/year?y=${yearNum + 1}` : null}
      />

      {/* Summary */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border p-4 text-center">
        <Stat label="Income" value={formatMoney(data.incomeTotal, household)} />
        <Stat label="Spent" value={formatMoney(data.spentTotal, household)} />
        <Stat
          label="Saved"
          value={formatMoney(saved, household)}
          tone={saved >= 0 ? 'positive' : 'negative'}
        />
      </div>

      {data.spentTotal === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No spendings recorded in {yearNum}.
        </div>
      ) : (
        <div className="flex flex-col gap-6 tablet:gap-8 lg:grid lg:grid-cols-2 lg:items-start lg:gap-12">
          <div className="min-w-0">
            <h2 className="mb-2 text-sm font-medium text-muted-foreground">Spending by month</h2>
            <YearBars data={data.byMonth} />
          </div>
          <div className="min-w-0">
            <h2 className="mb-3 text-sm font-medium text-muted-foreground">Buckets vs. goals</h2>
            <BucketGoals data={data.byBucket} income={data.incomeTotal} targets={targets} />
          </div>
          <div className="min-w-0">
            <h2 className="mb-1 text-sm font-medium text-muted-foreground">By category</h2>
            <CategoryBreakdown data={data.byCategory} total={data.spentTotal} />
          </div>
          <div className="min-w-0">
            <h2 className="mb-2 text-sm font-medium text-muted-foreground">Split by member</h2>
            <MemberYearBars
              byMonth={data.byMonth}
              data={data.byMember}
              members={members}
            />
          </div>
        </div>
      )}
    </div>
  );
}
