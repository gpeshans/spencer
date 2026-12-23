'use client';

import { type ComponentProps, useId, useState } from 'react';

import { useExpenseResolver } from '@/components/categories-provider';
import { useHousehold } from '@/components/household-provider';
import type { ViewControls } from '@/components/spendings/use-view-in-address';
import { Input } from '@/components/ui/input';
import { amountInputMode, formatAmountInput, parseAmount } from '@/lib/amount-input';
import { currencySymbol, todayISO } from '@/lib/format';
import { datePresets, type Person, readDay } from '@/lib/spendings-view';
import { cn } from '@/lib/utils';

// The four filters, the same in a panel under its button and in the phone's sheet.

export function DatesField({ controls: { shown, show, type, finishTyping } }: { controls: ViewControls }) {
  const { timeZone } = useHousehold();
  const name = useId();
  const day = { type: 'date', read: readDay, write: (value: string | null) => value ?? '', onTyped: finishTyping } as const;
  return (
    <Fieldset legend="Dates">
      <Choices>
        {datePresets(todayISO(timeZone)).map(({ label, from, to }) => (
          <Choice key={label} type="radio" name={name} checked={shown.from === from && shown.to === to} onChange={() => show({ from, to })}>
            {label}
          </Choice>
        ))}
      </Choices>
      <div className="grid gap-2">
        <Field label="From">
          <TypedInput {...day} value={shown.from} onType={(from) => type({ from })} />
        </Field>
        <Field label="To">
          <TypedInput {...day} value={shown.to} onType={(to) => type({ to })} />
        </Field>
      </div>
    </Fieldset>
  );
}

export function CategoryField({ controls: { shown, show }, categories }: { controls: ViewControls; categories: string[] }) {
  const resolve = useExpenseResolver();
  const chosen = shown.categories;
  return (
    <Fieldset legend="Category">
      <Choices>
        <Choice type="checkbox" checked={chosen.length === 0} onChange={() => show({ categories: [] })}>
          All
        </Choice>
        {categories.map((key) => {
          const { label, icon: Icon } = resolve(key);
          const isChosen = chosen.includes(key);
          return (
            <Choice
              key={key}
              type="checkbox"
              checked={isChosen}
              onChange={() => show({ categories: categories.filter((c) => (c === key ? !isChosen : chosen.includes(c))) })}
            >
              <Icon className="size-4 shrink-0" />
              {label}
            </Choice>
          );
        })}
      </Choices>
    </Fieldset>
  );
}

export function PersonField({ controls: { shown, show }, people }: { controls: ViewControls; people: Person[] }) {
  const name = useId();
  return (
    <Fieldset legend="Person">
      <Choices>
        {[{ id: null, name: 'Everyone' }, ...people].map(({ id, name: person }) => (
          <Choice key={id} type="radio" name={name} checked={shown.person === id} onChange={() => show({ person: id })}>
            {person}
          </Choice>
        ))}
      </Choices>
    </Fieldset>
  );
}

export function AmountField({ controls: { shown, type, finishTyping } }: { controls: ViewControls }) {
  const household = useHousehold();
  const amount = {
    inputMode: amountInputMode(household),
    placeholder: currencySymbol(household),
    read: (text: string) => {
      const value = parseAmount(text, household);
      return value > 0 ? value : null;
    },
    write: (value: number | null) => (value === null ? '' : formatAmountInput(value, household)),
    onTyped: finishTyping,
  } as const;
  return (
    <Fieldset legend="Amount">
      <div className="grid gap-2">
        <Field label="At least">
          <TypedInput {...amount} value={shown.min} onType={(min) => type({ min })} />
        </Field>
        <Field label="At most">
          <TypedInput {...amount} value={shown.max} onType={(max) => type({ max })} />
        </Field>
      </div>
    </Fieldset>
  );
}

/**
 * A field that is typed into. What someone typed stays exactly as it is, until
 * the value changes somewhere else, such as with "Clear filters".
 */
export function TypedInput<T extends string | number | null>({
  value,
  read,
  write,
  onType,
  onTyped,
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'onBlur' | 'onKeyDown'> & {
  value: T;
  /** What a text means, and how a value is written. */
  read: (text: string) => T;
  write: (value: T) => string;
  onType: (value: T) => void;
  onTyped: () => void;
}) {
  const [text, setText] = useState(() => write(value));
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    if (read(text) !== value) setText(write(value));
  }
  return (
    <Input
      {...props}
      value={text}
      onChange={(event) => {
        setText(event.target.value);
        onType(read(event.target.value));
      }}
      onBlur={onTyped}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return;
        // Leaving the field also puts away a phone's keyboard, which covers the results.
        if (window.matchMedia('(pointer: coarse)').matches) event.currentTarget.blur();
        else onTyped();
      }}
      className={cn('h-10 pointer-coarse:h-11', className)}
    />
  );
}

function Fieldset({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-col gap-3">{children}</div>
    </fieldset>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-2 text-sm text-muted-foreground [&_input]:text-foreground">
      {label}
      {children}
    </label>
  );
}

function Choices({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

/** A radio button or checkbox that looks like a pill. */
function Choice({ children, ...props }: ComponentProps<'input'>) {
  return (
    <label
      className={cn(
        'relative inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm transition-colors select-none hover:bg-muted pointer-coarse:h-10',
        'has-checked:border-transparent has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
      )}
    >
      <input {...props} className="sr-only" />
      {children}
    </label>
  );
}
