'use client';

import Link from 'next/link';
import { useOptimistic, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { useExpenseCategories } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import { SPENDINGS } from '@/components/nav-pages';
import { PageTitle } from '@/components/page-title';
import { SpendingActions } from '@/components/spending-actions';
import { SpendingFields } from '@/components/spending-fields';
import { SpendingRow } from '@/components/spending-row';
import { Button } from '@/components/ui/button';
import { addSpending } from '@/lib/actions/spendings';
import { send } from '@/lib/send';
import { readSpending, type SpendingFieldValues } from '@/lib/spending-input';
import type { AuthoredSpending } from '@/types/models';

export function AddSpendingForm({
  recent,
  today,
}: {
  recent: AuthoredSpending[];
  today: string;
}) {
  const [typed, setTyped] = useState<Omit<SpendingFieldValues, 'date'> & { date: string | null }>({
    amount: '',
    category: null,
    description: '',
    // Today, until they pick another: the page can stay open past midnight.
    date: null,
  });
  const values: SpendingFieldValues = { ...typed, date: typed.date ?? today };
  const [isPending, startTransition] = useTransition();
  const categories = useExpenseCategories();
  const household = useHousehold();
  const amountRef = useRef<HTMLInputElement>(null);
  const [optimisticRecent, addOptimistic] = useOptimistic<AuthoredSpending[], AuthoredSpending>(
    recent,
    (state, item) => [item, ...state].slice(0, 8),
  );

  const patch = (p: Partial<SpendingFieldValues>) => setTyped((v) => ({ ...v, ...p }));

  function handleSubmit() {
    const { spending, error } = readSpending(values, household);
    if (error !== null) {
      toast.error(error);
      return;
    }

    const nowIso = new Date().toISOString();
    const optimistic: AuthoredSpending = {
      id: `optimistic-${nowIso}`,
      group_id: '',
      user_id: '',
      amount: spending.amount,
      category: spending.category,
      bucket: categories.find((c) => c.key === spending.category)?.bucket ?? 'wants',
      description: spending.description.trim(),
      spent_on: spending.spentOn,
      created_at: nowIso,
      updated_at: nowIso,
      authorName: 'You',
    };

    startTransition(async () => {
      addOptimistic(optimistic);
      const res = await send(addSpending(spending));
      if (!res.error) {
        toast.success('Spending added');
        return;
      }
      toast.error(res.error);
      // Give the entry back, unless they are already typing the next one.
      setTyped((now) => (now.amount || now.description ? now : typed));
    });

    // Reset for rapid entry; keep category + date, and keep the amount focused.
    patch({ amount: '', description: '' });
    amountRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-6 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] tablet:pb-6 md:grid md:grid-cols-2 md:items-start lg:gap-12">
      <div className="flex min-w-0 flex-col gap-6">
        <PageTitle>Add spending</PageTitle>

        <SpendingFields
          value={values}
          onChange={patch}
          today={today}
          amountRef={amountRef}
          autoFocusAmount
          onAmountEnter={handleSubmit}
        />

        {/* On a phone, fixed in the thumb zone, just above the bottom nav. */}
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 mx-auto w-full max-w-md border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 tablet:static tablet:max-w-none tablet:border-0 tablet:p-0 tablet:backdrop-blur-none">
          <Button
            onClick={handleSubmit}
            disabled={isPending}
            size="lg"
            className="h-14 w-full text-base"
          >
            {isPending ? 'Adding…' : 'Add spending'}
          </Button>
        </div>
      </div>

      {optimisticRecent.length > 0 && (
        <div className="min-w-0">
          <div className="mb-1 flex items-center justify-between text-sm font-medium">
            <h2 className="text-muted-foreground">Recent</h2>
            <Link href={SPENDINGS.href} className="-my-2 rounded-md py-3 underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              All spendings
            </Link>
          </div>
          <div className="divide-y">
            {optimisticRecent.map((s) => {
              // An optimistic row's id is synthetic, so editing or deleting it
              // would address a row the server doesn't have. It gets its
              // actions once revalidation swaps it for the stored one.
              const pending = s.id.startsWith('optimistic-');
              return (
                <SpendingRow
                  key={s.id}
                  category={s.category}
                  description={s.description}
                  amount={s.amount}
                  authorName={s.authorName}
                  dimmed={pending}
                  trailing={pending ? undefined : <SpendingActions spending={s} />}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
