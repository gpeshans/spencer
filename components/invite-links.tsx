'use client';

import { Copy, Link2, Share } from 'lucide-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cancelInvite, createInvite } from '@/lib/actions/members';
import { invitePath } from '@/lib/after-sign-in';
import { send } from '@/lib/send';

/** Makes invite links for the owner, and lists the ones still open. */
export function InviteLinks({
  open,
  isSecondary = false,
}: {
  open: { id: string; expires: string }[];
  /** Something else is the main thing to do on the page. */
  isSecondary?: boolean;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function create() {
    start(async () => {
      const res = await send(createInvite());
      if (res.error || !res.token) toast.error(res.error ?? 'Something went wrong. Please try again.');
      else setLink(`${window.location.origin}${invitePath(res.token)}`);
    });
  }

  function cancel(id: string) {
    start(async () => {
      const res = await send(cancelInvite(id));
      if (res.error) {
        toast.error(res.error);
        return;
      }
      // The link on screen may be the one that was cancelled.
      setLink(null);
      toast.success('Invite link cancelled');
    });
  }

  return (
    <section aria-labelledby="invites-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="invites-title" className="font-medium">
          Invite someone
        </h2>
        <p className="text-sm text-muted-foreground">
          Send them a link. It works for one person, for 7 days. They’ll see and be able to change everything in this household.
        </p>
      </div>

      {link ? <NewLink link={link} /> : null}

      <Button variant={link || isSecondary ? 'outline' : 'default'} size="lg" className="h-11" disabled={pending} onClick={create}>
        <Link2 /> {link ? 'Create another link' : 'Create invite link'}
      </Button>

      {open.length > 0 && (
        <ul aria-label="Open invite links" className="flex flex-col divide-y rounded-2xl border px-4">
          {open.map((invite) => (
            <li key={invite.id} className="flex items-center gap-3 py-2">
              <p className="min-w-0 flex-1 text-sm">Not used yet, expires {invite.expires}</p>
              <Button
                size="lg"
                variant="ghost"
                disabled={pending}
                aria-label={`Cancel the link that expires ${invite.expires}`}
                onClick={() => cancel(invite.id)}
              >
                Cancel
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function NewLink({ link }: { link: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link copied');
    } catch {
      toast('Select the link above and copy it');
    }
  }

  async function share() {
    try {
      await navigator.share({ text: 'Join our household on Spencer', url: link });
    } catch {
      // They closed the share sheet.
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border p-4">
      <Input readOnly value={link} aria-label="Invite link" className="h-10" onFocus={(event) => event.target.select()} />
      <div className="flex gap-2">
        <Button size="lg" className="h-10 flex-1" onClick={copy}>
          <Copy /> Copy
        </Button>
        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <Button size="lg" variant="outline" className="h-10 flex-1" onClick={share}>
            <Share /> Share
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Copy it now: you won’t see it again. If you lose it, create another.</p>
    </div>
  );
}
