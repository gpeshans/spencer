'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';

import { useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import { Button } from '@/components/ui/button';
import { currencySymbol, formatMoney, formatRounded, isoDate, monthNames, monthRange, yearRange } from '@/lib/format';
import { viewHref } from '@/lib/spendings-view';
import { cn } from '@/lib/utils';
import { aboveAverage, averageMonth, type CategoryYear, monthsToShow, unitFor } from '@/lib/year-view';

const CELL = 'px-1 py-1.5 pointer-coarse:py-2.5 text-right whitespace-nowrap tabular-nums';
/** On a phone this is the last column: the list above the table has the totals. */
const AVERAGE = 'pr-4 pl-3 wide:pr-1';
const TOTAL = 'hidden pr-4 wide:table-cell';
/** Stays in view while the months scroll under it. */
const FIRST = 'sticky left-0 z-10 bg-background pr-3 pl-3.5 text-left font-normal';
/** Fades what is half under it: "25.830" must not read as "5.830". */
const FADE = 'after:absolute after:inset-y-0 after:left-full after:w-6 after:bg-linear-to-r after:from-background after:to-transparent';
const LINK = 'block rounded-md outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset';

/**
 * Each category by month: where it is more than usual, and since when. Every
 * amount leads to its spendings. On a phone the table opens below the list of
 * categories; with more room it takes the list's place.
 */
export function CategoryMonths({
  year,
  categories,
  byMonth,
  currentMonth,
}: {
  year: number;
  categories: CategoryYear[];
  byMonth: { spent: number; income: number }[];
  /** The one that isn't over yet, January being 0. Null for another year. */
  currentMonth: number | null;
}) {
  const household = useHousehold();
  const { locale } = household;
  const resolve = useExpenseResolver();
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  // Where not all months fit, the latest ones are what to look at first.
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth });
  }, [isOpen, year]);

  const shown = monthsToShow(categories, currentMonth);
  const long = monthNames(locale, 'long');
  const short = monthNames(locale, 'short');
  const monthStart = (month: number) => new Date(year, month, 1);
  const first = cn(FIRST, isScrolled && FADE);
  const allYear = { from: yearRange(monthStart(0)).start, to: yearRange(monthStart(0)).end };

  const spent = byMonth.map((month) => month.spent);
  const income = byMonth.map((month) => month.income);
  const saved = byMonth.map((month) => month.income - month.spent);
  const unit = unitFor(Math.max(...spent, ...income));
  const inUnit = (amount: number | null) => (amount ? formatRounded(amount / unit.size, unit.decimals, locale) : '–');
  const total = (months: number[]) => months.reduce((sum, amount) => sum + amount, 0);
  const sums = [
    { label: 'Spent', months: spent },
    ...(total(income) > 0 ? [{ label: 'Income', months: income }, { label: 'Saved', months: saved }] : []),
  ];

  return (
    <>
      {shown.length > 1 && (
        <Button
          variant="outline"
          size="lg"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className="mt-3 h-11 w-full wide:hidden"
        >
          Compare the months
          <ChevronDown className={cn('transition-transform', isOpen && 'rotate-180')} />
        </Button>
      )}
      <div className={cn('mt-3 wide:mt-0 wide:block', !isOpen && 'hidden')}>
        <div
          ref={scroller}
          onScroll={({ currentTarget }) => setIsScrolled(currentTarget.scrollLeft > 0)}
          className="-mx-4 overflow-x-auto"
        >
          <table className="w-full border-separate border-spacing-x-0.5 border-spacing-y-0.5 text-[13px]">
            <caption className="sr-only">Spendings by category and month</caption>
            <thead className="text-muted-foreground">
              <tr>
                <th scope="col" className={first}>
                  <span className="sr-only">Category</span>
                </th>
                {shown.map((month) => (
                  <th key={month} scope="col" className="p-0 font-normal">
                    <Link href={`/overview?m=${isoDate(monthStart(month)).slice(0, 7)}`} prefetch={false} aria-label={long[month]} className={cn(CELL, LINK)}>
                      {short[month]}
                    </Link>
                  </th>
                ))}
                <th scope="col" className={cn(CELL, AVERAGE, 'font-normal')}>
                  Average
                </th>
                <th scope="col" className={cn(CELL, TOTAL, 'font-normal')}>
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {categories.map((row) => {
                const { label, color } = resolve(row.category);
                const average = averageMonth(row.months, shown, currentMonth);
                return (
                  <tr key={row.category}>
                    <th scope="row" className={first}>
                      <Link
                        href={viewHref({ categories: [row.category], ...allYear })}
                        prefetch={false}
                        title={label}
                        className={cn(LINK, '-mx-1.5 flex max-w-32 items-center gap-2 px-1.5 py-1.5 tablet:max-w-44 pointer-coarse:py-2.5')}
                      >
                        <span className="size-3 shrink-0 rounded-[3px]" style={{ background: color }} />
                        <span className="truncate">{label}</span>
                      </Link>
                    </th>
                    {shown.map((month) => {
                      const amount = row.months[month];
                      if (!amount) {
                        return (
                          <td key={month} className={cn(CELL, 'text-muted-foreground/60')}>
                            –
                          </td>
                        );
                      }
                      const { start, end } = monthRange(monthStart(month));
                      const above = aboveAverage(amount, average);
                      const name = `${label}, ${long[month]}: ${formatMoney(amount, household)}`;
                      return (
                        <td key={month} className="p-0">
                          <Link
                            href={viewHref({ categories: [row.category], from: start, to: end })}
                            prefetch={false}
                            title={name}
                            aria-label={name}
                            className={cn(CELL, LINK)}
                            style={above > 0 ? { background: shade(above) } : undefined}
                          >
                            {inUnit(amount)}
                          </Link>
                        </td>
                      );
                    })}
                    <td className={cn(CELL, AVERAGE, 'text-muted-foreground')}>{inUnit(average)}</td>
                    <td className={cn(CELL, TOTAL, 'font-medium')}>{inUnit(row.total)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              {sums.map(({ label, months }, index) => (
                <tr key={label} className={cn('font-medium', index === 0 && '*:border-t *:pt-2')}>
                  <th scope="row" className={cn(first, 'py-1.5 font-medium')}>
                    {label}
                  </th>
                  {[...shown.map((month) => months[month]), averageMonth(months, shown, currentMonth), total(months)].map((amount, column) => (
                    <td
                      key={column}
                      className={cn(
                        CELL,
                        column === shown.length && AVERAGE,
                        column === shown.length + 1 && TOTAL,
                        (amount ?? 0) < 0 && 'text-red-600 dark:text-red-400',
                      )}
                    >
                      {inUnit(amount)}
                    </td>
                  ))}
                </tr>
              ))}
            </tfoot>
          </table>
        </div>
        <p className="mt-2 text-xs text-pretty text-muted-foreground">
          In {unit.name && `${unit.name} of `}
          {currencySymbol(household)}, rounded.{' '}
          <span className="mr-1 inline-block size-2.5 rounded-[2px] align-baseline" style={{ background: shade(0.6) }} />
          More than in an average month.
          {currentMonth !== null && shown.length > 1 && ` The average leaves out ${long[currentMonth]}, which isn’t over yet.`}
        </p>
      </div>
    </>
  );
}

/** The more above the average, the deeper: from just visible to where the text on it still reads well. */
function shade(above: number): string {
  return `rgb(28 126 214 / ${0.08 + above * 0.24})`;
}
