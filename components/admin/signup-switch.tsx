'use client';

import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { setMaxHouseholds, setSignupOpen } from '@/lib/actions/households';
import type { Result } from '@/lib/actions/result';
import { MAX_HOUSEHOLDS } from '@/lib/households';
import { send } from '@/lib/send';

/** Opens Spencer to everyone, up to a number of households, or keeps it to the people the admin adds. */
export function SignupSwitch({ open, households, max }: { open: boolean; households: number; max: number }) {
  const [pending, start] = useTransition();
  const [isEditing, setEditing] = useState(false);
  const isFull = households >= max;

  function save(action: () => Promise<Result>, done: string) {
    start(async () => {
      const res = await send(action());
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(done);
      setEditing(false);
    });
  }

  return (
    <section aria-label="Sign-up" className="flex flex-col gap-3 rounded-2xl border p-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-medium">Sign-up is {open ? (isFull ? 'full' : 'open') : 'closed'}</h2>
          <p className="text-xs text-muted-foreground">
            {!open
              ? 'Only people you add below can sign in.'
              : isFull
                ? 'Nobody new can start a household until you raise the limit.'
                : 'Anyone with a Google account can start a household of their own.'}
          </p>
        </div>
        <Button
          variant="outline"
          className="h-10 px-4"
          disabled={pending}
          onClick={() => save(() => setSignupOpen(!open), open ? 'Sign-up is closed' : isFull ? 'Sign-up is on, but full' : 'Sign-up is open')}
        >
          {open ? 'Close sign-up' : 'Open sign-up'}
        </Button>
      </div>
      <div className="border-t pt-3">
        {isEditing ? (
          <LimitForm
            max={max}
            pending={pending}
            onSave={(next) => save(() => setMaxHouseholds(next), `Sign-up now stops at ${next} households`)}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-sm">
              {households} of {max} households
              <span className="block text-xs text-muted-foreground">Sign-up stops by itself when they’re all taken.</span>
            </p>
            <Button variant="ghost" className="h-10 px-4" disabled={pending} onClick={() => setEditing(true)}>
              Change limit
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

function LimitForm({
  max,
  pending,
  onSave,
  onCancel,
}: {
  max: number;
  pending: boolean;
  onSave: (max: number) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [value, setValue] = useState(String(max));
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(Number(value));
      }}
    >
      <div className="flex max-w-60 min-w-20 flex-1 flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium whitespace-nowrap">
          Number of households
        </label>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_HOUSEHOLDS}
          step={1}
          required
          autoFocus
          className="h-10"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </div>
      <Button type="submit" className="h-10 px-4" disabled={pending}>
        {pending ? 'Saving…' : 'Save'}
      </Button>
      <Button type="button" variant="ghost" className="h-10 px-3" disabled={pending} onClick={onCancel}>
        Cancel
      </Button>
    </form>
  );
}
