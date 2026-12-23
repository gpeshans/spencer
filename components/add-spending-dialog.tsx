'use client';

import { type FormEvent, type ReactElement, useRef, useState } from 'react';
import { toast } from 'sonner';

import { useHousehold } from '@/components/household-provider';
import { SpendingFields } from '@/components/spending-fields';
import { Button } from '@/components/ui/button';
import { Sheet, SheetActions, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { addSpending } from '@/lib/actions/spendings';
import { todayISO } from '@/lib/format';
import { readSpending, type SpendingFieldValues } from '@/lib/spending-input';

/**
 * Adds a spending without leaving the page. Phones have a whole page for it
 * (AddSpendingForm), made for the thumb and for entering several in a row.
 */
export function AddSpendingDialog({ trigger }: { trigger: ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={trigger} />
      <SheetContent className="px-4 pt-3">
        {/* Unmounted when it closes, so every opening starts empty and on today's date. */}
        <Form onDone={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

function Form({ onDone }: { onDone: () => void }) {
  const household = useHousehold();
  const today = todayISO(household.timeZone);
  const [values, setValues] = useState<SpendingFieldValues>({ amount: '', category: null, description: '', date: today });
  // Not a transition: that would last until the page behind shows its new
  // numbers, and hold up the next entry.
  const [saving, setSaving] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const patch = (change: Partial<SpendingFieldValues>) => setValues((current) => ({ ...current, ...change }));

  async function save(another: boolean) {
    const { spending, error } = readSpending(values, household.locale);
    if (error !== null) {
      toast.error(error);
      return;
    }
    setSaving(true);
    const res = await addSpending(spending).catch(() => ({ error: 'Couldn’t save it. Check your connection and try again.' }));
    setSaving(false);
    // Stay open, so what they typed isn't lost.
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success('Spending added');
    if (!another) {
      onDone();
      return;
    }
    // The next one is often from the same day and category.
    patch({ amount: '', description: '' });
    amountRef.current?.focus();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // Enter keeps working while the button is disabled.
    if (!saving) void save(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <SheetTitle>Add spending</SheetTitle>
      <SpendingFields value={values} onChange={patch} today={today} compact amountRef={amountRef} />
      <SheetActions className="grid-cols-2">
        <Button type="button" variant="outline" size="lg" className="h-12" disabled={saving} onClick={() => void save(true)}>
          Save and add another
        </Button>
        <Button type="submit" size="lg" className="h-12" disabled={saving}>
          {saving ? 'Adding…' : 'Add spending'}
        </Button>
      </SheetActions>
    </form>
  );
}
