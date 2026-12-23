'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { useIncomeCategories } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import { Button } from '@/components/ui/button';
import { saveIncome } from '@/lib/actions/income';
import { amountHint, amountInputMode, formatAmountInput, parseAmount } from '@/lib/amount-input';
import { currencySymbol, formatMoney } from '@/lib/format';
import { send } from '@/lib/send';
import { cn } from '@/lib/utils';

export function IncomeForm({
  current,
  next,
}: {
  current: Record<string, number>;
  /** As a step of the setup: the page of the one after it. */
  next?: string;
}) {
  const router = useRouter();
  const categories = useIncomeCategories();
  const household = useHousehold();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      categories.map((c) => [c.key, current[c.key] ? formatAmountInput(current[c.key], household) : '']),
    ),
  );
  // The income whose amount couldn't be read when saving, until it's typed again.
  const [unreadable, setUnreadable] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // A category added since this page opened has nothing typed yet.
  const typed = (category: string) => values[category] ?? '';
  const items = categories.map(({ key }) => ({
    category: key,
    amount: typed(key).trim() ? parseAmount(typed(key), household) : 0,
  }));
  const total = items.reduce((sum, { amount }) => sum + (amount || 0), 0);

  function save(event: React.FormEvent) {
    event.preventDefault();
    const wrong = items.find(({ amount }) => Number.isNaN(amount));
    if (wrong) {
      setUnreadable(wrong.category);
      document.getElementById(inputId(wrong.category))?.focus();
      toast.error(amountHint(household));
      return;
    }
    startTransition(async () => {
      const res = await send(saveIncome(items));
      if (res.error) toast.error(res.error);
      else if (next) startTransition(() => router.push(next));
      else toast.success('Income saved');
    });
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      {categories.map((c) => {
        const Icon = c.icon;
        return (
          <div key={c.key} className="flex items-center gap-3">
            {/* On the narrowest phones its room goes to the amount. */}
            <div
              className="flex size-10 shrink-0 items-center justify-center rounded-full max-[22.5rem]:hidden"
              style={{ backgroundColor: `${c.color}1a`, color: c.color }}
            >
              <Icon className="size-5" />
            </div>
            <label htmlFor={inputId(c.key)} className="min-w-0 flex-1 font-medium wrap-break-word">
              {c.label}
            </label>
            <div className="flex items-center gap-1 rounded-lg border px-3 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-aria-invalid:border-destructive has-aria-invalid:ring-3 has-aria-invalid:ring-destructive/20">
              <span className="text-muted-foreground">{currencySymbol(household)}</span>
              <input
                id={inputId(c.key)}
                value={typed(c.key)}
                onChange={(e) => {
                  setValues((v) => ({ ...v, [c.key]: e.target.value }));
                  if (unreadable === c.key) setUnreadable(null);
                }}
                inputMode={amountInputMode(household)}
                placeholder="0"
                aria-invalid={unreadable === c.key || undefined}
                className={cn(
                  'bg-transparent py-2 text-right font-medium tabular-nums outline-none',
                  typed(c.key).length > 9 ? 'w-32' : 'w-24',
                )}
              />
            </div>
          </div>
        );
      })}

      <div className="flex items-center justify-between border-t pt-4">
        <span className="text-sm text-muted-foreground">Monthly total</span>
        <span className="text-lg font-semibold tabular-nums">{formatMoney(total, household)}</span>
      </div>

      <Button type="submit" disabled={isPending} size="lg" className={cn('h-12 w-full', next && 'text-base')}>
        {isPending ? 'Saving…' : next ? 'Continue' : 'Save income'}
      </Button>
    </form>
  );
}

const inputId = (category: string) => `inc-${category}`;
