'use client';

import { Trash2 } from 'lucide-react';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import { Button } from '@/components/ui/button';
import { Sheet, SheetActions, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { deleteSpending } from '@/lib/actions/spendings';
import { formatDay, formatMoney } from '@/lib/format';
import { send } from '@/lib/send';
import type { AuthoredSpending } from '@/types/models';

/** Asks first: nothing brings a deleted spending back, and it may be someone else's. */
export function DeleteSpendingButton({ spending, className }: { spending: AuthoredSpending; className?: string }) {
  const household = useHousehold();
  const { label } = useExpenseResolver()(spending.category);
  const [pending, startTransition] = useTransition();
  const name = spending.description || label;

  function confirm() {
    startTransition(async () => {
      const res = await send(deleteSpending(spending.id));
      if (res.error) toast.error(res.error);
      else toast.success('Spending deleted');
    });
  }

  return (
    <Sheet>
      <SheetTrigger aria-label={`Delete ${name}`} className={className}>
        <Trash2 className="size-4" />
      </SheetTrigger>
      <SheetContent className="gap-5 px-4 pt-3">
        <div className="flex flex-col gap-1">
          <SheetTitle>Delete this spending?</SheetTitle>
          <SheetDescription className="wrap-anywhere">
            {name}, {formatMoney(spending.amount, household)}, {formatDay(spending.spent_on, household.locale)}. This can’t be undone.
          </SheetDescription>
        </div>
        <SheetActions className="grid-cols-2">
          <SheetClose render={<Button variant="outline" size="lg" className="h-12" disabled={pending} />}>Cancel</SheetClose>
          <Button variant="destructive" size="lg" className="h-12" disabled={pending} onClick={confirm}>
            {pending ? 'Deleting…' : 'Delete'}
          </Button>
        </SheetActions>
      </SheetContent>
    </Sheet>
  );
}
