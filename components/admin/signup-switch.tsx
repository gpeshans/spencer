'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { setSignupOpen } from '@/lib/actions/households';
import { send } from '@/lib/send';

/** Opens Spencer to everyone, or keeps it to the people the admin adds. */
export function SignupSwitch({ open }: { open: boolean }) {
  const [pending, start] = useTransition();

  function change() {
    start(async () => {
      const res = await send(setSignupOpen(!open));
      if (res.error) toast.error(res.error);
      else toast.success(open ? 'Sign-up is closed' : 'Sign-up is open');
    });
  }

  return (
    <section aria-label="Sign-up" className="flex items-center gap-3 rounded-2xl border p-4">
      <div className="min-w-0 flex-1">
        <h2 className="font-medium">Sign-up is {open ? 'open' : 'closed'}</h2>
        <p className="text-xs text-muted-foreground">
          {open
            ? 'Anyone with a Google account can start a household of their own.'
            : 'Only people you add below can sign in.'}
        </p>
      </div>
      <Button variant="outline" className="h-10 px-4" disabled={pending} onClick={change}>
        {pending ? 'Saving…' : open ? 'Close sign-up' : 'Open sign-up'}
      </Button>
    </section>
  );
}
