'use client';

import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { saveHousehold } from '@/lib/actions/households';
import { CURRENCIES, LOCALES, type AdminHousehold, type HouseholdInput } from '@/lib/households';

const NEW: HouseholdInput = { name: '', currency: 'EUR', locale: 'de-DE', timeZone: 'Europe/Berlin' };

export function HouseholdForm({
  initial,
  timeZones,
  onDone,
}: {
  initial?: AdminHousehold;
  timeZones: string[];
  onDone: () => void;
}) {
  const id = useId();
  const [values, setValues] = useState<HouseholdInput>(() => {
    const { name, currency, locale, timeZone } = initial ?? NEW;
    return { name, currency, locale, timeZone };
  });
  const [pending, start] = useTransition();
  const set = (change: Partial<HouseholdInput>) => setValues((current) => ({ ...current, ...change }));

  function save(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const res = await saveHousehold(initial?.id ?? null, values);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(initial ? 'Household saved' : 'Household created');
      onDone();
    });
  }

  return (
    <form onSubmit={save} className={initial ? 'flex flex-col gap-4' : 'flex flex-col gap-4 rounded-2xl border p-4'}>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-name`}>Name</Label>
        <Input
          id={`${id}-name`}
          required
          maxLength={80}
          value={values.name}
          onChange={(event) => set({ name: event.target.value })}
          autoComplete="off"
          className="h-10"
        />
      </div>
      <Select
        id={`${id}-currency`}
        label="Currency"
        value={values.currency}
        options={CURRENCIES}
        onChange={(currency) => set({ currency })}
      />
      {initial && values.currency !== initial.currency && (
        <p className="-mt-2 text-xs text-muted-foreground">
          Amounts already saved keep their number: 100 {initial.currency} becomes 100 {values.currency}.
        </p>
      )}
      <Select
        id={`${id}-locale`}
        label="Numbers and dates"
        value={values.locale}
        options={LOCALES}
        onChange={(locale) => set({ locale })}
      />
      <Select
        id={`${id}-time-zone`}
        label="Time zone"
        value={values.timeZone}
        options={timeZones.map((zone) => ({ value: zone, label: zone.replaceAll('_', ' ') }))}
        onChange={(timeZone) => set({ timeZone })}
      />
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="h-10 flex-1" disabled={pending} onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 flex-1" disabled={pending}>
          {pending ? 'Saving…' : initial ? 'Save' : 'Create'}
        </Button>
      </div>
    </form>
  );
}

/** A native select: on a phone it opens the system picker, which suits the long time zone list. */
function Select({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  // A value set in the database that isn't offered here stays selectable.
  const known = options.some((option) => option.value === value);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
      >
        {!known && <option value={value}>{value}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
