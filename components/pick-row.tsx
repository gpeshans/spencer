'use client';

import { ChevronDown } from 'lucide-react';
import { useId } from 'react';

import { CategoryBreakdown } from '@/components/category-breakdown';
import { SpendingActions } from '@/components/spending-actions';
import { SpendingRow } from '@/components/spending-row';
import { useIsWide } from '@/components/use-is-wide';
import { sortSpendings } from '@/lib/month-view';
import { totalsByCategory } from '@/lib/totals';
import { cn } from '@/lib/utils';
import type { AuthoredSpending } from '@/types/models';

/** Picks something on a chart. What was pressed comes along, so that it can be kept in view. */
export type OnPick = (key: string, pressed: Element) => void;

/** The spendings that a row of a chart adds up. */
interface Behind {
  label: string;
  color: string;
  total: number;
  spendings: AuthoredSpending[];
}

/**
 * A row of a chart, to pick. Where there is room for a table, the table then lists
 * the spendings behind the row. Where there isn't, they open below it.
 */
export function PickRow({
  behind,
  isPicked,
  onPick,
  className,
  children,
}: {
  behind: Behind;
  isPicked: boolean;
  /** Left out for a row with nothing behind it. */
  onPick?: (pressed: Element) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const isWide = useIsWide();
  const panelId = useId();
  const look = cn('-mx-2 rounded-xl px-2 text-left', className);
  // The same box whether or not it can be picked, so that the chart keeps its rhythm.
  if (!onPick) return <div className={look}>{children}</div>;

  return (
    <div className="flex flex-col">
      <button
        type="button"
        onClick={(event) => onPick(event.currentTarget)}
        className={cn(look, 'transition outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted aria-pressed:bg-muted')}
        {...(isWide ? { 'aria-pressed': isPicked } : { 'aria-expanded': isPicked, 'aria-controls': panelId })}
      >
        {children}
      </button>
      {isPicked && !isWide && <SpendingsBehind id={panelId} {...behind} />}
    </div>
  );
}

/** Shows that a row opens. */
export function PickChevron({ isPicked }: { isPicked: boolean }) {
  return (
    <ChevronDown
      aria-hidden
      className={cn('size-4 shrink-0 text-muted-foreground transition-transform wide:hidden', isPicked && 'rotate-180')}
    />
  );
}

/**
 * The categories behind a row, then the spendings behind those. The spendings
 * follow the order of the categories, the biggest first in each, so that the
 * categories read as a table of contents for them. They don't show their dates,
 * so an order by date would look arbitrary.
 */
function SpendingsBehind({ id, label, color, total, spendings }: Behind & { id: string }) {
  const byCategory = totalsByCategory(spendings);
  const byAmount = sortSpendings(spendings, 'highest');

  return (
    <div id={id} role="region" aria-label={label} className="mt-2 mb-1 border-l-2 pl-3" style={{ borderColor: `${color}66` }}>
      <CategoryBreakdown data={byCategory} total={total} />
      <div className="mt-2 divide-y border-t">
        {byCategory.flatMap(({ category }) =>
          byAmount
            .filter((spending) => spending.category === category)
            .map((spending) => (
              <SpendingRow
                key={spending.id}
                category={spending.category}
                description={spending.description}
                amount={spending.amount}
                authorName={spending.authorName}
                trailing={<SpendingActions spending={spending} />}
              />
            )),
        )}
      </div>
    </div>
  );
}
