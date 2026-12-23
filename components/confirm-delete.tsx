'use client';

import { type FormEvent, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetActions, SheetClose, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import type { Result } from '@/lib/actions/result';
import { send } from '@/lib/send';

/** What has to be typed before a lot is deleted at once. */
const WORD = 'delete';

/** Asks before deleting something: nothing brings it back. */
export function ConfirmDelete({
  trigger,
  title,
  children,
  isTyped = false,
  action,
  done,
  onDone,
}: {
  /** What opens the question: a SheetTrigger. */
  trigger: React.ReactNode;
  title: string;
  /** What is deleted. */
  children: React.ReactNode;
  /** Has them type a word first, for what mustn't happen by a slip. */
  isTyped?: boolean;
  action: () => Promise<Result>;
  /** Said once it's deleted, unless the action itself moves on to another page. */
  done?: string;
  onDone?: () => void;
}) {
  const [pending, start] = useTransition();
  const [typed, setTyped] = useState('');
  const isReady = !pending && (!isTyped || typed.trim().toLowerCase() === WORD);

  function confirm(event: FormEvent) {
    event.preventDefault();
    // Enter keeps working while the button is disabled.
    if (!isReady) return;
    start(async () => {
      const res = await send(action());
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if (done) toast.success(done);
      onDone?.();
    });
  }

  return (
    <Sheet onOpenChange={() => setTyped('')}>
      {trigger}
      <SheetContent className="gap-5 px-4 pt-3">
        <form onSubmit={confirm} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <SheetTitle className="wrap-anywhere">{title}</SheetTitle>
            <SheetDescription className="wrap-anywhere">{children} This can’t be undone.</SheetDescription>
          </div>
          {isTyped && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="delete-word">Type “{WORD}” to confirm</Label>
              <Input
                id="delete-word"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="h-12"
              />
            </div>
          )}
          <SheetActions className="grid-cols-2">
            <SheetClose render={<Button variant="outline" size="lg" className="h-12" disabled={pending} />}>Cancel</SheetClose>
            <Button type="submit" variant="destructive" size="lg" className="h-12" disabled={!isReady}>
              {pending ? 'Deleting…' : 'Delete'}
            </Button>
          </SheetActions>
        </form>
      </SheetContent>
    </Sheet>
  );
}
