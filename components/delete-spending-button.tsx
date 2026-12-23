'use client';

import { Trash2 } from 'lucide-react';

import { useExpenseResolver } from '@/components/categories-provider';
import { ConfirmDelete } from '@/components/confirm-delete';
import { useHousehold } from '@/components/household-provider';
import { SheetTrigger } from '@/components/ui/sheet';
import { deleteSpending } from '@/lib/actions/spendings';
import { formatDay, formatMoney } from '@/lib/format';
import type { AuthoredSpending } from '@/types/models';

/** Asks first: it may be someone else's. */
export function DeleteSpendingButton({ spending, className }: { spending: AuthoredSpending; className?: string }) {
  const household = useHousehold();
  const { label } = useExpenseResolver()(spending.category);
  const name = spending.description || label;
  return (
    <ConfirmDelete
      trigger={
        <SheetTrigger aria-label={`Delete ${name}`} className={className}>
          <Trash2 className="size-4" />
        </SheetTrigger>
      }
      title="Delete this spending?"
      action={() => deleteSpending(spending.id)}
      done="Spending deleted"
    >
      {name}, {formatMoney(spending.amount, household)}, {formatDay(spending.spent_on, household.locale)}.
    </ConfirmDelete>
  );
}
