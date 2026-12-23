import { formatMoney, withBreak } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { HouseholdSettings } from '@/types/models';

/** The longest amount of which three fit side by side: on a phone, and in large type on a tablet. */
const LONGEST_ON_PHONE = 11;
const LONGEST_ON_TABLET = 15;

/** What a month or a year came to: income, spent and what is left of it. */
export function PeriodTotals({
  income,
  spent,
  rest,
  note,
  household,
}: {
  income: number;
  spent: number;
  /** What to call the rest: a month still has it left, a year has saved it. */
  rest: 'Left' | 'Saved';
  /** How what was spent compares with the period before. */
  note?: string | null;
  household: Pick<HouseholdSettings, 'currency' | 'locale'>;
}) {
  const left = income - spent;
  const totals = [
    { label: 'Income', value: formatMoney(income, household) },
    { label: 'Spent', value: formatMoney(spent, household) },
    {
      label: rest,
      value: formatMoney(left, household),
      tone: left >= 0 ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400',
    },
  ];
  const longest = Math.max(...totals.map(({ value }) => value.length));
  const isLong = longest > LONGEST_ON_PHONE;

  return (
    <div
      className={cn(
        'grid grid-cols-3 gap-x-2 gap-y-2 rounded-2xl border p-4 text-center tablet:gap-x-4 tablet:gap-y-1 tablet:px-5 tablet:text-left',
        isLong && 'max-tablet:grid-cols-1 max-tablet:text-left',
      )}
    >
      {totals.map(({ label, value, tone }) => (
        <div key={label} className={cn('min-w-0', isLong && 'max-tablet:flex max-tablet:items-baseline max-tablet:justify-between max-tablet:gap-3')}>
          <p className="text-xs text-muted-foreground tablet:text-sm">{label}</p>
          <p
            className={cn(
              'mt-0.5 text-sm leading-tight font-semibold tabular-nums tablet:text-xl wide:text-2xl wide:tracking-tight',
              isLong && 'max-tablet:mt-0 max-tablet:text-base',
              longest > LONGEST_ON_TABLET && 'tablet:text-base',
              tone,
            )}
          >
            {/* Instead of running into the next one. */}
            {withBreak(value)}
          </p>
        </div>
      ))}
      {/* Below all three on a phone, where one column is too narrow for it. */}
      {note && (
        <p
          className={cn(
            'col-span-3 text-xs text-balance text-muted-foreground tablet:col-span-2 tablet:col-start-2 tablet:text-sm',
            isLong && 'max-tablet:col-span-1',
          )}
        >
          {note}
        </p>
      )}
    </div>
  );
}
