'use client';

import { type FormEvent, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { useHousehold } from '@/components/household-provider';
import { SpendingFields } from '@/components/spending-fields';
import { Button } from '@/components/ui/button';
import { Sheet, SheetActions, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { updateSpending } from '@/lib/actions/spendings';
import { formatAmountInput } from '@/lib/amount-input';
import { formatShortDate, todayISO } from '@/lib/format';
import { send } from '@/lib/send';
import { readSpending, type SpendingFieldValues } from '@/lib/spending-input';
import type { AuthoredSpending } from '@/types/models';

/**
 * Sheet for editing one spending. The form lives in a child component so
 * that closing the sheet (which unmounts the portal) discards its state — the
 * next open re-seeds from the row as it now stands, after revalidation.
 */
export function EditSpendingSheet({
  spending,
  open,
  onOpenChange,
}: {
  spending: AuthoredSpending;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-5 px-4 pt-3" aria-label="Edit spending">
        <EditSpendingForm spending={spending} onDone={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}

function EditSpendingForm({
  spending,
  onDone,
}: {
  spending: AuthoredSpending;
  onDone: () => void;
}) {
  const household = useHousehold();
  const [values, setValues] = useState<SpendingFieldValues>({
    amount: formatAmountInput(spending.amount, household),
    category: spending.category,
    description: spending.description,
    date: spending.spent_on,
  });
  const [isPending, startTransition] = useTransition();

  function save(event: FormEvent) {
    event.preventDefault();
    // Enter keeps working while the button is disabled.
    if (isPending) return;
    const { spending: edited, error } = readSpending(values, household);
    if (error !== null) {
      toast.error(error);
      return;
    }

    startTransition(async () => {
      const res = await send(updateSpending({ id: spending.id, ...edited }));
      // Leave the sheet open on failure so the edits aren't thrown away.
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success('Spending updated');
      onDone();
    });
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <div>
        <SheetTitle>Edit spending</SheetTitle>
        <p className="text-xs text-muted-foreground">
          Added by {spending.authorName} · {formatShortDate(spending.created_at, household)}
        </p>
      </div>

      <SpendingFields
        value={values}
        onChange={(patch) => setValues((v) => ({ ...v, ...patch }))}
        today={todayISO(household.timeZone)}
        compact
      />

      <SheetActions className="grid-cols-[1fr_2fr]">
        <Button type="button" variant="outline" size="lg" className="h-12" onClick={onDone} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" className="h-12" disabled={isPending}>
          {isPending ? 'Saving…' : 'Save'}
        </Button>
      </SheetActions>
    </form>
  );
}
