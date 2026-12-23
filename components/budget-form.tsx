'use client';

import { Minus, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { useExpenseCategories } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import { Button } from '@/components/ui/button';
import { saveBucketTargets } from '@/lib/actions/categories';
import { nudgedShare, readShare, shareProblem, type Shares, totalShare } from '@/lib/budget';
import { type Bucket, BUCKETS, type BucketKey } from '@/lib/categories';
import { formatMoney } from '@/lib/format';
import { send } from '@/lib/send';
import { cn } from '@/lib/utils';

/** The budget: how a month's income is split between the four buckets. */
export function BudgetForm({
  initial,
  income,
  next,
}: {
  initial: Shares;
  /** A month's, to say what each share comes to. */
  income: number;
  /** As a step of the setup: the page of the one after it. */
  next?: string;
}) {
  const router = useRouter();
  const household = useHousehold();
  const categories = useExpenseCategories();
  const [typed, setTyped] = useState<Record<BucketKey, string>>(() => byBucket(({ key }) => String(initial[key])));
  const [pending, start] = useTransition();

  const shares = byBucket(({ key }) => readShare(typed[key]));
  const total = totalShare(shares);
  const problem = shareProblem(total);
  const set = (key: BucketKey, share: string) => setTyped((current) => ({ ...current, [key]: share }));
  const amount = (share: number) => formatMoney((income * share) / 100, household);

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (problem) return;
    start(async () => {
      const res = await send(saveBucketTargets(shares));
      if (res.error) toast.error(res.error);
      else if (next) start(() => router.push(next));
      else toast.success('Budget saved');
    });
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted">
        {BUCKETS.map(({ key, color }) => (
          <div
            key={key}
            className="transition-[width] duration-200 motion-reduce:transition-none"
            style={{ width: `${(shares[key] / Math.max(total, 100)) * 100}%`, background: color }}
          />
        ))}
      </div>

      {BUCKETS.map(({ key, label, color }) => (
        <div key={key} className="flex items-start gap-3">
          <div className="min-w-0 flex-1 py-2">
            <label htmlFor={`share-${key}`} className="flex items-baseline gap-2 text-sm font-medium">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />
              {label}
              <span className="sr-only">in percent</span>
            </label>
            <p className="mt-0.5 pl-4.5 text-xs text-muted-foreground">
              {categories
                .filter(({ bucket }) => bucket === key)
                .map((category) => category.label)
                .join(', ')}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <div className="flex items-center rounded-lg border transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
              <Nudge label={`Less for ${label}`} onClick={() => set(key, String(nudgedShare(shares[key], 'down')))}>
                <Minus className="size-4" />
              </Nudge>
              <input
                id={`share-${key}`}
                value={typed[key]}
                onChange={(event) => set(key, event.target.value)}
                onFocus={(event) => event.target.select()}
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                className="w-12 bg-transparent py-2 text-right font-medium tabular-nums outline-none"
              />
              <span className="text-muted-foreground">%</span>
              <Nudge label={`More for ${label}`} onClick={() => set(key, String(nudgedShare(shares[key], 'up')))}>
                <Plus className="size-4" />
              </Nudge>
            </div>
            {income > 0 && <p className="text-sm tabular-nums">{amount(shares[key])}</p>}
          </div>
        </div>
      ))}

      <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-t pt-4">
        <span className="text-sm text-muted-foreground">{income > 0 ? 'Of your monthly income' : 'Total'}</span>
        <span role="status" className={cn('font-semibold tabular-nums', problem && 'text-destructive')}>
          {problem ?? (income > 0 ? amount(100) : '100%')}
        </span>
      </div>
      {income === 0 && (
        <p className="-mt-2 text-xs text-pretty text-muted-foreground">
          With your monthly income added, each share also shows as an amount.
        </p>
      )}

      <Button type="submit" disabled={pending || problem !== null} size="lg" className={cn('h-12 w-full', next && 'text-base')}>
        {pending ? 'Saving…' : next ? 'Continue' : 'Save budget'}
      </Button>
    </form>
  );
}

const byBucket = <Value,>(value: (bucket: Bucket) => Value) =>
  Object.fromEntries(BUCKETS.map((bucket) => [bucket.key, value(bucket)])) as Record<BucketKey, Value>;

function Nudge({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground"
    >
      {children}
    </button>
  );
}
