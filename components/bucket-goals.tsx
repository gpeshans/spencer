'use client';

import Link from 'next/link';

import { useHousehold } from '@/components/household-provider';
import { type OnPick, PickChevron, PickRow } from '@/components/pick-row';
import { BUCKETS, type BucketKey } from '@/lib/categories';
import { formatMoney } from '@/lib/format';
import type { AuthoredSpending, BucketTotal } from '@/types/models';

/**
 * Bullet-style goal chart: one bar per bucket comparing actual spend to its
 * target share of income. The colored fill is the actual % of income; the
 * vertical tick marks the target %. Each bar has its own scale (with headroom)
 * so small buckets stay readable — identity is carried by label + amounts.
 *
 * With `onPick` and the month's `spendings` the bars can be picked (PickRow). The
 * year view has no spendings to show for them, so there they only inform.
 */
export function BucketGoals({
  data,
  income,
  targets,
  spendings = [],
  picked = null,
  onPick,
}: {
  data: BucketTotal[];
  income: number;
  targets: Record<BucketKey, number>;
  spendings?: AuthoredSpending[];
  picked?: string | null;
  onPick?: OnPick;
}) {
  const household = useHousehold();
  const actualByBucket = new Map(data.map((d) => [d.bucket, d.total]));
  const hasIncome = income > 0;

  return (
    <div className="flex flex-col gap-4">
      {BUCKETS.map((b) => {
        const actual = actualByBucket.get(b.key) ?? 0;
        const targetPct = targets[b.key] ?? b.defaultTargetPct;
        const targetAmount = (income * targetPct) / 100;
        const actualPct = hasIncome ? (actual / income) * 100 : 0;
        const scaleMax = Math.max(actualPct, targetPct, 1) * 1.25;

        const canPick = onPick !== undefined && actual > 0;
        const isPicked = canPick && picked === b.key;

        return (
          <PickRow
            key={b.key}
            className="flex flex-col gap-1.5 py-1"
            isPicked={isPicked}
            onPick={canPick ? (pressed) => onPick(b.key, pressed) : undefined}
            // By the spending's own bucket, as in the bar's amount, so that they add up to it.
            behind={{ label: `${b.label} spendings`, color: b.color, total: actual, spendings: spendings.filter((s) => s.bucket === b.key) }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: b.color }} />
                <span className="truncate font-medium">{b.label}</span>
                {canPick && <PickChevron isPicked={isPicked} />}
              </span>
              <span className="ml-auto shrink-0 tabular-nums">
                <span className="font-medium">{formatMoney(actual, household)}</span>
                {hasIncome && (
                  <span className="text-muted-foreground"> / {formatMoney(targetAmount, household)}</span>
                )}
              </span>
            </div>

            <div className="relative h-2.5 rounded-full bg-muted">
              <div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{ width: `${(actualPct / scaleMax) * 100}%`, background: b.color }}
              />
              {hasIncome && (
                <span
                  aria-hidden
                  className="absolute inset-y-[-2px] w-0.5 rounded-full bg-foreground/70"
                  style={{ left: `${(targetPct / scaleMax) * 100}%` }}
                />
              )}
            </div>

            {hasIncome && (
              <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
                <span>{Math.round(actualPct)}% of income</span>
                <span>goal {Math.round(targetPct)}%</span>
              </div>
            )}
          </PickRow>
        );
      })}

      {!hasIncome && (
        <p className="text-xs text-muted-foreground">
          <Link href="/income" className="font-medium text-foreground underline underline-offset-4">
            Set your monthly income
          </Link>{' '}
          to compare your spending with your budget.
        </p>
      )}
    </div>
  );
}
