'use client';

import { ChevronDown, ListFilter, Search, X } from 'lucide-react';

import { useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import { AmountField, CategoryField, DatesField, PersonField, TypedInput } from '@/components/spendings/filter-fields';
import type { ViewControls } from '@/components/spendings/use-view-in-address';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetActions, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { amountsLabel, datesLabel, hasFilters, NO_FILTERS, type Person, type SpendingsView } from '@/lib/spendings-view';
import { cn } from '@/lib/utils';

/**
 * Search and filters in one row above what they apply to. With enough room each
 * filter has its own button; on a phone they share one, and what is chosen shows
 * below it.
 */
export function SpendingsFilters({
  controls,
  categories,
  people,
  resultLabel,
}: {
  controls: ViewControls;
  /** Every category's key, in the order to offer them. */
  categories: string[];
  people: Person[];
  /** e.g. "34 spendings" */
  resultLabel: string;
}) {
  const { shown, show, type, finishTyping } = controls;
  const household = useHousehold();
  const resolve = useExpenseResolver();

  // With one person there is nobody to tell apart.
  const withPeople = people.length > 1;
  const chosen = shown.categories.map((key) => resolve(key).label);
  const labels = {
    dates: datesLabel(shown, household.locale),
    category: chosen.length === 0 ? 'All categories' : chosen.length === 1 ? chosen[0] : `${chosen.length} categories`,
    person: people.find(({ id }) => id === shown.person)?.name ?? 'Everyone',
    amount: amountsLabel(shown, household),
  };
  const chips: { label: string; without: Partial<SpendingsView> }[] = [
    ...(shown.from || shown.to ? [{ label: labels.dates, without: { from: null, to: null } }] : []),
    ...shown.categories.map((key, i) => ({ label: chosen[i], without: { categories: shown.categories.filter((c) => c !== key) } })),
    ...(shown.person ? [{ label: labels.person, without: { person: null } }] : []),
    ...(shown.min || shown.max ? [{ label: labels.amount, without: { min: null, max: null } }] : []),
  ];

  return (
    <div role="search" aria-label="Spendings" className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-40">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <TypedInput
            type="search"
            aria-label="Search notes"
            placeholder="Search notes"
            enterKeyHint="search"
            maxLength={200}
            autoComplete="off"
            value={shown.search}
            read={(text) => text.trim()}
            write={(value) => value}
            onType={(search) => type({ search })}
            onTyped={finishTyping}
            className="appearance-none pl-9 @2xl:h-9 @2xl:pointer-coarse:h-10"
          />
        </div>

        <Sheet>
          <SheetTrigger render={<Button variant="outline" className="h-10 px-3 pointer-coarse:h-11 @2xl:hidden" />}>
            <ListFilter />
            Filters
          </SheetTrigger>
          <SheetContent className="gap-6 px-4 pt-3">
            <SheetTitle>Filters</SheetTitle>
            <DatesField controls={controls} />
            <CategoryField controls={controls} categories={categories} />
            {withPeople && <PersonField controls={controls} people={people} />}
            <AmountField controls={controls} />
            <SheetActions className="grid-cols-[1fr_2fr]">
              <Button
                variant="outline"
                size="lg"
                className="h-12"
                disabled={chips.length === 0}
                // What is searched for stays: it's outside, in its own field.
                onClick={() => show({ ...NO_FILTERS, search: shown.search })}
              >
                Clear
              </Button>
              <SheetClose render={<Button size="lg" className="h-12" />}>Show {resultLabel}</SheetClose>
            </SheetActions>
          </SheetContent>
        </Sheet>

        <div className="hidden flex-wrap gap-2 @2xl:flex">
          <FilterButton name="Dates" label={labels.dates} isSet={Boolean(shown.from || shown.to)}>
            <DatesField controls={controls} />
          </FilterButton>
          <FilterButton name="Category" label={labels.category} isSet={chosen.length > 0} className="w-96">
            <CategoryField controls={controls} categories={categories} />
          </FilterButton>
          {withPeople && (
            <FilterButton name="Person" label={labels.person} isSet={shown.person !== null}>
              <PersonField controls={controls} people={people} />
            </FilterButton>
          )}
          <FilterButton name="Amount" label={labels.amount} isSet={Boolean(shown.min || shown.max)}>
            <AmountField controls={controls} />
          </FilterButton>
          {hasFilters(shown) && (
            <Button variant="ghost" size="lg" onClick={() => show(NO_FILTERS)}>
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {chips.length > 0 && (
        <ul aria-label="Filters in use" className="flex flex-wrap gap-2 @2xl:hidden">
          {chips.map(({ label, without }) => (
            <li key={label} className="max-w-full">
              <button
                type="button"
                aria-label={`Remove filter: ${label}`}
                onClick={() => show(without)}
                className="flex h-10 max-w-full items-center gap-1.5 rounded-full bg-muted pr-2.5 pl-3.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="truncate">{label}</span>
                <X className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FilterButton({
  name,
  label,
  isSet,
  className,
  children,
}: {
  name: string;
  /** What it is set to. */
  label: string;
  isSet: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={`${name}: ${label}`}
        render={<Button variant="outline" size="lg" className={cn('max-w-64', isSet && 'border-foreground/50 bg-muted dark:border-foreground/50')} />}
      >
        <span className="truncate">{label}</span>
        <ChevronDown className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent aria-label={name} className={className}>
        {children}
      </PopoverContent>
    </Popover>
  );
}
