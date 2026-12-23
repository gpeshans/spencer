'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CURRENCIES } from '@/lib/currencies';
import { formatDayHeading, formatMoney, todayISO } from '@/lib/format';
import type { HouseholdInput } from '@/lib/households';
import { LOCALE_GROUPS, LOCALES } from '@/lib/locales';
import { send } from '@/lib/send';
import { cn } from '@/lib/utils';

/** A household's name, currency, number format and time zone. */
export function HouseholdForm({
  initial,
  isNew = false,
  timeZones,
  onSave,
  onSaved,
  onCancel,
  next,
  className,
}: {
  initial: HouseholdInput;
  /** It doesn't exist yet, so it has no amounts a new currency would change. */
  isNew?: boolean;
  timeZones: string[];
  onSave: (values: HouseholdInput) => Promise<{ error: string | null }>;
  onSaved?: () => void;
  onCancel?: () => void;
  /** As a step of the setup: the page of the one after it. */
  next?: string;
  className?: string;
}) {
  const router = useRouter();
  const id = useId();
  const [values, setValues] = useState<HouseholdInput>(() => {
    const { name, currency, locale, timeZone } = initial;
    return { name, currency, locale, timeZone };
  });
  const [pending, start] = useTransition();
  const set = (change: Partial<HouseholdInput>) => setValues((current) => ({ ...current, ...change }));

  function save(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const res = await send(onSave(values));
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if (next) {
        start(() => router.push(next));
        return;
      }
      toast.success(isNew ? 'Household created' : 'Household saved');
      onSaved?.();
    });
  }

  return (
    <form onSubmit={save} className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-name`}>Name</Label>
        <Input
          id={`${id}-name`}
          required
          maxLength={80}
          value={values.name}
          placeholder={isNew ? 'For example, The Millers' : undefined}
          onChange={(event) => set({ name: event.target.value })}
          autoComplete="off"
          className="h-10"
        />
      </div>
      <Select
        id={`${id}-currency`}
        label="Currency"
        value={values.currency}
        offered={CURRENCIES.map(({ value }) => value)}
        onChange={(currency) => set({ currency })}
      >
        <Options options={CURRENCIES} />
      </Select>
      {!isNew && values.currency !== initial.currency && (
        <p className="-mt-2 text-xs text-muted-foreground">
          Amounts already saved keep their number: 100 {initial.currency} becomes 100 {values.currency}.
        </p>
      )}
      <Select
        id={`${id}-locale`}
        label="Numbers and dates"
        value={values.locale}
        offered={LOCALES}
        onChange={(locale) => set({ locale })}
      >
        {LOCALE_GROUPS.map(({ label, locales }) => (
          <optgroup key={label} label={label}>
            <Options options={locales} />
          </optgroup>
        ))}
      </Select>
      {/* The server may still be on another day than the browser. */}
      <p className="-mt-2 text-xs text-muted-foreground" suppressHydrationWarning>
        For example, {formatMoney(1234.5, values)} on {formatDayHeading(todayISO(values.timeZone), values.locale)}.
      </p>
      <Select
        id={`${id}-time-zone`}
        label="Time zone"
        value={values.timeZone}
        offered={timeZones}
        onChange={(timeZone) => set({ timeZone })}
      >
        <Options options={timeZones.map((zone) => ({ value: zone, label: zone.replaceAll('_', ' ') }))} />
      </Select>
      <div className="flex gap-2">
        {onCancel && (
          <Button type="button" variant="outline" className="h-10 flex-1" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" className={cn('flex-1', next ? 'h-12 text-base' : 'h-10')} disabled={pending}>
          {pending ? 'Saving…' : next ? 'Continue' : isNew ? 'Create household' : 'Save'}
        </Button>
      </div>
    </form>
  );
}

/** A native select: on a phone it opens the system picker, which suits these long lists. */
function Select({
  id,
  label,
  value,
  offered,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  offered: readonly string[];
  onChange: (value: string) => void;
  /** An <option> for each value offered. */
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:pointer-fine:text-sm"
      >
        {/* A value set in the database that isn't offered here stays selectable. */}
        {!offered.includes(value) && <option value={value}>{value}</option>}
        {children}
      </select>
    </div>
  );
}

function Options({ options }: { options: readonly { value: string; label: string }[] }) {
  return options.map(({ value, label }) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}
