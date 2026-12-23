'use client';

import { type Ref, useMemo } from 'react';

import { useExpenseCategories, useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import { Input } from '@/components/ui/input';
import { amountInputMode } from '@/lib/amount-input';
import { textOn } from '@/lib/categories';
import { currencySymbol } from '@/lib/format';
import type { SpendingFieldValues } from '@/lib/spending-input';
import { cn } from '@/lib/utils';

/**
 * The four inputs every spending is made of, shared by the add page and the add
 * and edit dialogs. Only the fields live here: each caller keeps its own buttons
 * and decides what happens after saving, which is where they differ.
 */
export function SpendingFields({
  value,
  onChange,
  today,
  compact,
  amountRef,
  autoFocusAmount,
  onAmountEnter,
}: {
  value: SpendingFieldValues;
  onChange: (patch: Partial<SpendingFieldValues>) => void;
  today: string;
  /** Shrinks the amount block for the dialogs, where vertical space is scarce. */
  compact?: boolean;
  amountRef?: Ref<HTMLInputElement>;
  autoFocusAmount?: boolean;
  onAmountEnter?: () => void;
}) {
  const active = useExpenseCategories();
  const resolve = useExpenseResolver();
  const household = useHousehold();

  // Editing a spending filed under a since-retired category must not force
  // re-categorising it, so the selected key is always offered even when it has
  // been archived out of the picker. (The add form never hits this branch.)
  const categories = useMemo(() => {
    const selected = value.category;
    if (!selected || active.some((c) => c.key === selected)) return active;
    return [...active, resolve(selected)];
  }, [active, resolve, value.category]);

  return (
    <>
      {/* Amount — the primary input. A label, so that a tap anywhere in the box starts typing. */}
      <label
        className={cn(
          'flex cursor-text items-end justify-center gap-1 rounded-2xl bg-muted px-4',
          compact ? 'py-5' : 'py-8',
        )}
      >
        <span
          className={cn(
            'font-medium text-muted-foreground',
            compact ? 'pb-1 text-xl' : 'pb-2 text-2xl',
          )}
        >
          {currencySymbol(household)}
        </span>
        <input
          ref={amountRef}
          value={value.amount}
          onChange={(e) => onChange({ amount: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onAmountEnter?.();
          }}
          inputMode={amountInputMode(household)}
          enterKeyHint="done"
          autoFocus={autoFocusAmount}
          placeholder="0"
          aria-label="Amount"
          className={cn(
            'w-full max-w-[65%] bg-transparent text-center font-semibold tabular-nums outline-none placeholder:text-muted-foreground/40',
            compact ? 'text-4xl' : 'text-5xl',
            // Keep every digit in view: 120000,50, or a few billion rials.
            value.amount.length > 7 && (compact ? 'text-3xl' : 'text-4xl'),
            value.amount.length > 9 && (compact ? 'text-2xl' : 'text-3xl'),
          )}
        />
      </label>

      {/* Category chips: as many in a row as the form has room for. */}
      <div className="@container">
        <p className="mb-2 text-sm font-medium text-muted-foreground">Category</p>
        <div className="grid grid-cols-3 gap-2 @xs:grid-cols-4 @md:grid-cols-5 @2xl:grid-cols-6">
          {categories.map((c) => {
            const Icon = c.icon;
            const active = value.category === c.key;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ category: c.key })}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl border px-px py-2 text-[11px] font-medium transition active:scale-95',
                  active ? 'border-transparent' : 'border-border bg-card text-muted-foreground',
                )}
                style={active ? { backgroundColor: c.color, color: textOn(c.color) } : undefined}
              >
                <Icon className="size-5" />
                <span className="line-clamp-2 w-full text-center leading-tight tracking-tight text-balance wrap-break-word hyphens-auto @sm:tracking-normal">{c.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Note + date */}
      <div className="flex flex-col gap-3">
        <Input
          value={value.description}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="Note (optional)"
          maxLength={200}
          className="h-11"
        />
        <label className="flex items-center justify-between rounded-lg border px-3 py-3 text-sm">
          <span className="text-muted-foreground">Date</span>
          <input
            type="date"
            value={value.date}
            max={today}
            onChange={(e) => onChange({ date: e.target.value })}
            className="bg-transparent text-right font-medium outline-none"
          />
        </label>
      </div>
    </>
  );
}
