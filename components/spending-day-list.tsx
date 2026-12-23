import { SpendingActions } from '@/components/spending-actions';
import { SpendingRow } from '@/components/spending-row';
import { formatDayHeading, formatMoney } from '@/lib/format';
import type { AuthoredSpending, HouseholdSettings } from '@/types/models';

/** Groups spendings by day. They come sorted by day already. */
export function SpendingDayList({
  spendings,
  household,
  isExcerpt = false,
}: {
  spendings: AuthoredSpending[];
  household: HouseholdSettings;
  /** Some spendings out of many years: names the year, and leaves out the totals of days that may not be complete. */
  isExcerpt?: boolean;
}) {
  const groups = new Map<string, AuthoredSpending[]>();
  for (const s of spendings) {
    const arr = groups.get(s.spent_on);
    if (arr) arr.push(s);
    else groups.set(s.spent_on, [s]);
  }

  return (
    <div className="flex flex-col gap-5">
      {[...groups.entries()].map(([day, items]) => {
        const dayTotal = items.reduce((sum, i) => sum + Number(i.amount), 0);
        return (
          <div key={day}>
            <div className="mb-0.5 flex items-baseline justify-between">
              {/* Browsers and the server don't always punctuate a date the same way. */}
              <h3 className="text-sm font-medium text-muted-foreground" suppressHydrationWarning>
                {formatDayHeading(day, household.locale, { withYear: isExcerpt })}
              </h3>
              {!isExcerpt && (
                <span className="text-sm tabular-nums text-muted-foreground">
                  {formatMoney(dayTotal, household)}
                </span>
              )}
            </div>
            <div className="divide-y">
              {items.map((s) => (
                <SpendingRow
                  key={s.id}
                  category={s.category}
                  description={s.description}
                  amount={s.amount}
                  authorName={s.authorName}
                  trailing={<SpendingActions spending={s} />}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
