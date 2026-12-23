import { isValid, parse, parseISO, startOfYear } from 'date-fns';
import type { Metadata } from 'next';

import { BucketGoals } from '@/components/bucket-goals';
import { CategoryBreakdown } from '@/components/category-breakdown';
import { CategoryMonths } from '@/components/category-months';
import { MemberYearBars } from '@/components/member-year-bars';
import { PeriodSwitcher } from '@/components/period-switcher';
import { PeriodTotals } from '@/components/period-totals';
import { RefreshOnReturn } from '@/components/refresh-on-return';
import { YearBars } from '@/components/year-bars';
import { getBucketTargets } from '@/lib/categories-data';
import { comparisonLabel } from '@/lib/comparison';
import { todayISO } from '@/lib/format';
import { isShared } from '@/lib/members';
import { getYearData } from '@/lib/reports';
import { requireGroupContext } from '@/lib/session';
import { monthOf } from '@/lib/year-view';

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
  const [data, targets] = await Promise.all([getYearData(year, household), getBucketTargets()]);

  const yearNum = year.getFullYear();
  const today = todayISO(household.timeZone);
  const currentYear = Number(today.slice(0, 4));
  const canGoNext = yearNum < currentYear;

  return (
    <div className="flex flex-col gap-6 px-4 pb-6 pt-4">
      <RefreshOnReturn />
      <PeriodSwitcher
        title={String(yearNum)}
        unit="year"
        previous={`/year?y=${yearNum - 1}`}
        next={canGoNext ? `/year?y=${yearNum + 1}` : null}
      />

      <PeriodTotals
        income={data.incomeTotal}
        spent={data.spentTotal}
        rest="Saved"
        note={data.comparison && comparisonLabel(data.comparison, household)}
        household={household}
      />

      {data.spentTotal === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No spendings recorded in {yearNum}.
        </div>
      ) : (
        <div className="flex flex-col gap-6 tablet:gap-8 wide:grid wide:grid-cols-[3fr_2fr] wide:gap-x-12">
          <section className="min-w-0">
            <h2 className="mb-2 text-sm font-medium text-muted-foreground">By month</h2>
            <YearBars data={data.byMonth} />
          </section>
          <section className="min-w-0">
            <h2 className="mb-3 text-sm font-medium text-muted-foreground">Buckets vs. goals</h2>
            <BucketGoals data={data.byBucket} income={data.incomeTotal} targets={targets} />
          </section>
          <section className="min-w-0 wide:col-span-2">
            <h2 className="mb-1 text-sm font-medium text-muted-foreground">By category</h2>
            <div className="wide:hidden">
              <CategoryBreakdown data={data.categories} total={data.spentTotal} />
            </div>
            <CategoryMonths
              year={yearNum}
              categories={data.categories}
              byMonth={data.byMonth}
              currentMonth={yearNum === currentYear ? monthOf(today) : null}
            />
          </section>
          {isShared(members, data.byMember.map(({ userId }) => userId)) && (
            <section className="min-w-0 wide:col-span-2">
              <h2 className="mb-2 text-sm font-medium text-muted-foreground">Split by member</h2>
              <MemberYearBars byMonth={data.byMonth} data={data.byMember} members={members} />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
