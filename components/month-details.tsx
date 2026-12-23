'use client';

import { useMemo, useRef, useState } from 'react';

import { BucketGoals } from '@/components/bucket-goals';
import { useExpenseResolver } from '@/components/categories-provider';
import { CategoryBreakdown } from '@/components/category-breakdown';
import { CategoryPie } from '@/components/category-pie';
import { useHousehold } from '@/components/household-provider';
import { MemberSplit } from '@/components/member-split';
import { SpendingDayList } from '@/components/spending-day-list';
import { FilterChip } from '@/components/spendings/filter-chip';
import { SpendingsTable } from '@/components/spendings/spendings-table';
import { Button } from '@/components/ui/button';
import { useIsWide } from '@/components/use-is-wide';
import { BUCKETS, type BucketKey } from '@/lib/categories';
import { formatMoney } from '@/lib/format';
import { memberName } from '@/lib/members';
import { lookInto, NO_PICKS, pick, type Picks, sortSpendings } from '@/lib/month-view';
import type { SpendingsSort } from '@/lib/spendings-view';
import { sum, totalsByBucket } from '@/lib/totals';
import { cn } from '@/lib/utils';
import type { AuthoredSpending, GroupMember } from '@/types/models';

/**
 * Where a month's money went. On wide screens the charts are there to pick from:
 * a bucket, a category and a person together decide what the table under them
 * lists, and what the other charts split up. On a phone a chart opens what is
 * behind a row, and the list has everything.
 */
export function MonthDetails({
  spendings,
  members,
  income,
  targets,
}: {
  spendings: AuthoredSpending[];
  members: GroupMember[];
  income: number;
  targets: Record<BucketKey, number>;
}) {
  const household = useHousehold();
  const resolve = useExpenseResolver();
  const isWide = useIsWide();
  const [picks, setPicks] = useState(NO_PICKS);
  const [sort, setSort] = useState<SpendingsSort>('newest');
  const list = useRef<HTMLElement>(null);

  // A phone has no table to filter: there, what is picked only opens its row.
  const filter = isWide ? picks : NO_PICKS;
  const { byCategory, byMember, listed } = useMemo(() => lookInto(spendings, filter), [spendings, filter]);
  const byBucket = useMemo(() => totalsByBucket(spendings), [spendings]);
  const categories = {
    data: byCategory,
    total: byCategory.reduce((total, category) => total + category.total, 0),
    picked: filter.category,
    onPick: isWide ? (key: string, pressed: Element) => onPick('category', key, pressed) : undefined,
  };
  // With one person there is nothing to split, and no need to say who recorded what.
  const withPeople = members.length > 1 || spendings.some((spending) => spending.user_id !== members[0]?.id);

  // Both can be long, so they aren't drawn again each time a row is opened or picked.
  const dayList = useMemo(() => <SpendingDayList spendings={spendings} household={household} />, [spendings, household]);
  const table = useMemo(
    () => (
      <SpendingsTable
        spendings={sortSpendings(listed, sort)}
        sort={sort}
        onSort={setSort}
        withPeople={withPeople}
        className="hidden wide:table"
      />
    ),
    [listed, sort, withPeople],
  );

  const names = {
    bucket: BUCKETS.find(({ key }) => key === filter.bucket)?.label,
    category: filter.category === null ? undefined : resolve(filter.category).label,
    person: filter.person === null ? undefined : memberName(members.find(({ id }) => id === filter.person) ?? FORMER_MEMBER),
  };
  const inUse = (['bucket', 'category', 'person'] as const).flatMap((kind) => (names[kind] ? [{ kind, label: names[kind] }] : []));

  function onPick(kind: keyof Picks, key: string, pressed: Element) {
    if (isWide && list.current && picks[kind] !== key) showStartOf(list.current, pressed);
    setPicks(pick(picks, kind, key));
  }

  return (
    // The rest of the height goes to the last row, or a long list of categories would pull the two charts beside it apart.
    <div className="flex flex-col gap-6 tablet:gap-8 wide:grid wide:grid-cols-2 wide:grid-rows-[auto_1fr_auto] wide:gap-x-12 xl:grid-cols-[2fr_3fr]">
      <section>
        <SectionTitle>Buckets vs. goals</SectionTitle>
        <BucketGoals
          data={byBucket}
          income={income}
          targets={targets}
          spendings={spendings}
          picked={picks.bucket}
          onPick={(key, pressed) => onPick('bucket', key, pressed)}
        />
      </section>

      <section className="@container min-w-0 wide:col-start-2 wide:row-span-2 wide:row-start-1">
        {/* Below the buckets of a phone the donut speaks for itself. */}
        <SectionTitle about={[names.person, names.bucket]} className="sr-only wide:not-sr-only wide:mb-3">
          By category
        </SectionTitle>
        {/* Side by side where this column has the room. */}
        <div className="flex flex-col gap-6 @lg:flex-row @lg:items-start">
          <CategoryPie {...categories} />
          <div className="min-w-0 flex-1 @lg:self-center">
            <CategoryBreakdown {...categories} />
          </div>
        </div>
      </section>

      {withPeople && (
        <section className="min-w-0">
          <SectionTitle about={[names.category ?? names.bucket]}>Split by member</SectionTitle>
          <MemberSplit
            data={byMember}
            members={members}
            total={sum(spendings)}
            spendings={spendings}
            picked={picks.person}
            onPick={(key, pressed) => onPick('person', key, pressed)}
          />
        </section>
      )}

      {/* Keeps its height when a pick leaves few spendings, or the page would jump up under the pointer. */}
      <section ref={list} className="@container min-w-0 wide:col-span-2 wide:min-h-96">
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-2 wide:mb-1 wide:min-h-10">
          <h2 className="mr-1 text-sm font-medium text-muted-foreground">{inUse.length > 0 ? 'Spendings' : 'All spendings'}</h2>
          {inUse.map(({ kind, label }) => (
            <FilterChip key={kind} label={label} onRemove={() => setPicks({ ...picks, [kind]: null })} className="h-8 pointer-coarse:h-10" />
          ))}
          <p role="status" className="ml-auto hidden text-sm text-muted-foreground wide:block">
            {new Intl.NumberFormat(household.locale).format(listed.length)} {listed.length === 1 ? 'spending' : 'spendings'}
            {inUse.length > 0 && (
              <>
                {', '}
                <span className="font-medium text-foreground">{formatMoney(sum(listed), household)}</span>
              </>
            )}
          </p>
        </div>
        <div className="wide:hidden">{dayList}</div>
        {listed.length > 0 ? (
          table
        ) : (
          // Only after another month was opened: within a month, the charts offer nothing that leads here.
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No spending matches all of this.
            <Button variant="outline" size="lg" onClick={() => setPicks(NO_PICKS)}>
              Clear filters
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

const FORMER_MEMBER = { display_name: 'Former member', email: null };

/** A chart's title, and what of the month it is about when that isn't all of it. */
function SectionTitle({ about = [], className, children }: { about?: (string | undefined)[]; className?: string; children: string }) {
  const names = about.filter(Boolean).join(', ');
  return (
    <h2 className={cn('mb-3 text-sm font-medium text-muted-foreground', className)}>
      {children}
      {names && <span className="text-foreground">: {names}</span>}
    </h2>
  );
}

/** Scrolls until the start of the list can be seen, but never so far that what was pressed can't be. */
function showStartOf(list: Element, pressed: Element) {
  const isBelow = list.getBoundingClientRect().top + 200 - window.innerHeight;
  const canMove = pressed.getBoundingClientRect().top - 16;
  const top = Math.min(isBelow, canMove);
  const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (top > 0) window.scrollBy({ top, behavior: isCalm ? 'auto' : 'smooth' });
}
