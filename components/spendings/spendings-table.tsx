'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';

import { useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import { SpendingActions } from '@/components/spending-actions';
import { formatDay, formatMoney } from '@/lib/format';
import type { SpendingsSort } from '@/lib/spendings-view';
import { cn } from '@/lib/utils';
import type { AuthoredSpending } from '@/types/models';

const CELL = 'border-b px-2';

/** Spendings as a table, for pages with room for one. Its Date and Amount headings sort it. */
export function SpendingsTable({
  spendings,
  sort,
  onSort,
  withPeople,
  className,
}: {
  spendings: AuthoredSpending[];
  sort: SpendingsSort;
  onSort: (sort: SpendingsSort) => void;
  /** Whether to say who recorded each: not needed where only one person ever has. */
  withPeople: boolean;
  className?: string;
}) {
  const household = useHousehold();
  return (
    // Wider than its column by the outer cells' padding, so that its text lines up with the page.
    <table className={cn('-mx-2 w-[calc(100%+1rem)] border-separate border-spacing-0 text-sm', className)}>
      <caption className="sr-only">Spendings</caption>
      <thead className="text-left text-muted-foreground">
        <tr>
          <SortHeading label="Date" sort={sort} onSort={onSort} down="newest" up="oldest" />
          <Heading>Category</Heading>
          <Heading>Note</Heading>
          {withPeople && <Heading>Person</Heading>}
          <SortHeading label="Amount" sort={sort} onSort={onSort} down="highest" up="lowest" className="text-right" />
          <Heading>
            <span className="sr-only">Edit or delete</span>
          </Heading>
        </tr>
      </thead>
      <tbody>
        {spendings.map((spending) => (
          <tr key={spending.id} className="hover:bg-muted/50">
            {/* Browsers and the server don't always abbreviate a month the same way. */}
            <td className={cn(CELL, 'whitespace-nowrap tabular-nums')} suppressHydrationWarning>
              {formatDay(spending.spent_on, household.locale)}
            </td>
            <td className={cn(CELL, '@3xl:min-w-44')}>
              <CategoryName category={spending.category} />
            </td>
            {/* Takes the room that the others leave. */}
            <td className={cn(CELL, 'w-full min-w-28 py-1.5')}>
              <span className="line-clamp-2 wrap-anywhere">{spending.description}</span>
            </td>
            {withPeople && (
              <td className={cn(CELL, '@3xl:min-w-36')}>
                <span className="block max-w-28 truncate @3xl:max-w-32">{spending.authorName}</span>
              </td>
            )}
            <td className={cn(CELL, 'text-right font-medium whitespace-nowrap tabular-nums')}>{formatMoney(spending.amount, household)}</td>
            <td className={cn(CELL, 'py-1')}>
              <SpendingActions spending={spending} compact />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CategoryName({ category }: { category: string }) {
  const { label, color, icon: Icon } = useExpenseResolver()(category);
  return (
    <span className="flex max-w-44 items-center gap-2">
      <Icon className="size-4 shrink-0" style={{ color }} />
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Stays in view while the rows scroll under it. */
function Heading({ className, ...props }: React.ComponentProps<'th'>) {
  return <th scope="col" className={cn(CELL, 'sticky top-[env(safe-area-inset-top)] z-10 h-10 bg-background font-medium', className)} {...props} />;
}

function SortHeading({
  label,
  sort,
  onSort,
  down,
  up,
  className,
}: {
  label: string;
  sort: SpendingsSort;
  onSort: (sort: SpendingsSort) => void;
  /** The order it starts with, and the one a second press turns it to. */
  down: SpendingsSort;
  up: SpendingsSort;
  className?: string;
}) {
  const isDown = sort === down;
  const isSorted = isDown || sort === up;
  const Arrow = sort === up ? ArrowUp : ArrowDown;
  return (
    <Heading className={className} aria-sort={isSorted ? (isDown ? 'descending' : 'ascending') : undefined}>
      <button
        type="button"
        onClick={() => onSort(isDown ? up : down)}
        className={cn(
          'inline-flex h-10 items-center gap-1 rounded-md outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50',
          isSorted && 'text-foreground',
        )}
      >
        {label}
        <Arrow className={cn('size-3.5', !isSorted && 'opacity-40')} />
      </button>
    </Heading>
  );
}
