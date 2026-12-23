'use client';

import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

import { DownloadButton } from '@/components/download-button';
import { useHousehold } from '@/components/household-provider';
import { SpendingActions } from '@/components/spending-actions';
import { SpendingDayList } from '@/components/spending-day-list';
import { SpendingRow } from '@/components/spending-row';
import { SpendingsFilters } from '@/components/spendings/spendings-filters';
import { SpendingsTable } from '@/components/spendings/spendings-table';
import { useViewInAddress } from '@/components/spendings/use-view-in-address';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatMoney } from '@/lib/format';
import type { FoundSpendings } from '@/lib/reports';
import { hasFilters, NO_FILTERS, type Person, SORTS, SPENDINGS_PER_PAGE, type SpendingsSort, type SpendingsView, viewHref } from '@/lib/spendings-view';
import { cn } from '@/lib/utils';

/** Everything the household has spent: searched, filtered, sorted and added up. */
export function SpendingsBrowser({
  view,
  found,
  categories,
  people,
}: {
  view: SpendingsView;
  found: FoundSpendings;
  categories: string[];
  people: Person[];
}) {
  const household = useHousehold();
  const { isLoading, ...controls } = useViewInAddress(view);
  const { shown, show } = controls;
  const { spendings, count, total } = found;
  const number = (value: number) => new Intl.NumberFormat(household.locale).format(value);
  const countLabel = `${number(count)} ${count === 1 ? 'spending' : 'spendings'}`;
  const isByDay = view.sort === 'newest' || view.sort === 'oldest';

  return (
    <div className="@container flex flex-col gap-5">
      <SpendingsFilters controls={controls} categories={categories} people={people} resultLabel={countLabel} />

      {/* What was found last stays, dimmed, until the next is here. */}
      <section aria-labelledby="results-title" aria-busy={isLoading} className={cn('flex flex-col gap-3 transition-opacity', isLoading && 'opacity-50 delay-150')}>
        <h2 id="results-title" className="sr-only">
          Results
        </h2>
        {/* The total has a line to itself on a phone, and the count shares the next with the order and the download. */}
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 @2xl:flex @2xl:items-baseline">
          <div role="status" className="contents">
            <p className="col-span-2 text-3xl font-semibold tracking-tight wrap-anywhere">{formatMoney(total, household)}</p>
            <p className="flex min-h-10 items-center text-sm text-muted-foreground @2xl:min-h-0">{countLabel}</p>
          </div>
          {count > 0 && (
            <div className="flex items-center gap-2 @2xl:ml-auto">
              {count > 1 && <SortSelect sort={shown.sort} onSort={(sort) => show({ sort })} />}
              <DownloadButton
                address={viewHref({ ...view, page: 1 }, '/api/export/spendings')}
                size="lg"
                aria-label="Download these spendings"
              >
                <span className="hidden @2xl:inline">Download</span>
              </DownloadButton>
            </div>
          )}
        </div>

        {count === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            {hasFilters(view) ? (
              <div className="flex flex-col items-center gap-3">
                No spending matches all of this.
                <Button variant="outline" size="lg" onClick={() => show(NO_FILTERS)}>
                  Clear filters
                </Button>
              </div>
            ) : (
              'Nothing here yet. Spendings show up as soon as someone adds one.'
            )}
          </div>
        ) : (
          <>
            <SpendingsTable
              spendings={spendings}
              sort={shown.sort}
              onSort={(sort) => show({ sort })}
              withPeople={people.length > 1}
              className="hidden @2xl:table"
            />
            <div className="@2xl:hidden">
              {isByDay ? (
                <SpendingDayList spendings={spendings} household={household} isExcerpt />
              ) : (
                <div className="divide-y">
                  {spendings.map((spending) => (
                    <SpendingRow
                      key={spending.id}
                      category={spending.category}
                      description={spending.description}
                      amount={spending.amount}
                      authorName={spending.authorName}
                      day={spending.spent_on}
                      trailing={<SpendingActions spending={spending} />}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {count > SPENDINGS_PER_PAGE && (
          <nav aria-label="Pages of results" className="flex items-center justify-between gap-4 pt-1">
            <p className="text-sm text-muted-foreground">
              {number((view.page - 1) * SPENDINGS_PER_PAGE + 1)}–{number(Math.min(view.page * SPENDINGS_PER_PAGE, count))} of {number(count)}
            </p>
            <div className="flex gap-2">
              <PageLink view={view} step={-1} isThere={view.page > 1} onOpen={(page) => show({ page })}>
                <ChevronLeft /> Previous
              </PageLink>
              <PageLink view={view} step={1} isThere={view.page * SPENDINGS_PER_PAGE < count} onOpen={(page) => show({ page })}>
                Next <ChevronRight />
              </PageLink>
            </div>
          </nav>
        )}
      </section>
    </div>
  );
}

/** For the list, which has no headings to sort by. A phone opens its own picker for it. */
function SortSelect({ sort, onSort }: { sort: SpendingsSort; onSort: (sort: SpendingsSort) => void }) {
  return (
    <div className="relative @2xl:hidden">
      <select
        aria-label="Sort by"
        value={sort}
        onChange={(event) => onSort(event.target.value as SpendingsSort)}
        className="field-sizing-content h-10 appearance-none rounded-lg bg-transparent pr-6 text-right text-sm font-medium outline-none pointer-coarse:text-base focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {SORTS.map(({ value, label }) => (
          <option key={value} value={value} className="bg-background">
            {label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-0 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

function PageLink({
  view,
  step,
  isThere,
  onOpen,
  children,
}: {
  view: SpendingsView;
  step: -1 | 1;
  isThere: boolean;
  onOpen: (page: number) => void;
  children: React.ReactNode;
}) {
  const look = cn(buttonVariants({ variant: 'outline', size: 'lg' }));
  if (!isThere) {
    return (
      <span role="link" aria-disabled="true" className={cn(look, 'opacity-40')}>
        {children}
      </span>
    );
  }
  const page = view.page + step;
  return (
    <Link
      href={viewHref({ ...view, page })}
      className={look}
      // Dims what is here while the next page loads.
      onNavigate={(event) => {
        event.preventDefault();
        onOpen(page);
      }}
    >
      {children}
    </Link>
  );
}
