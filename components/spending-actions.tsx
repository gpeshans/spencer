'use client';

import { Pencil } from 'lucide-react';
import { useState } from 'react';

import { DeleteSpendingButton } from '@/components/delete-spending-button';
import { EditSpendingSheet } from '@/components/edit-spending-sheet';
import { cn } from '@/lib/utils';
import type { AuthoredSpending } from '@/types/models';

/**
 * The controls at the end of a spending's row: edit and delete. A row that is
 * still being saved has no id for them yet, so SpendingRow only shows what it is
 * given as `trailing`.
 */
export function SpendingActions({ spending, compact = false }: { spending: AuthoredSpending; compact?: boolean }) {
  const [editing, setEditing] = useState(false);
  const button = cn(
    'inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground/80 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-90',
    // A table's rows are closer together, but a finger still needs its room.
    compact ? 'size-8 pointer-coarse:size-11' : 'ml-1 size-11',
  );

  return (
    <span className="flex shrink-0">
      <button type="button" aria-label={`Edit ${spending.description || 'spending'}`} onClick={() => setEditing(true)} className={cn(button, 'hover:text-foreground')}>
        <Pencil className="size-4" />
      </button>
      <DeleteSpendingButton spending={spending} className={cn(button, 'hover:text-destructive')} />
      <EditSpendingSheet spending={spending} open={editing} onOpenChange={setEditing} />
    </span>
  );
}
