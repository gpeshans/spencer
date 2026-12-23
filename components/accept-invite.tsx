'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { acceptInvite } from '@/lib/actions/members';
import { isReachable } from '@/lib/reachable';
import { send } from '@/lib/send';

export function AcceptInvite({ token, household }: { token: string; household: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function join() {
    start(async () => {
      const res = await send(acceptInvite(token));
      if (res.error) {
        toast.error(res.error);
        // The link may have been used or cancelled since the page loaded.
        if (await isReachable()) router.refresh();
        return;
      }
      toast.success(`You joined ${household}`);
      router.replace('/');
    });
  }

  return (
    <Button size="lg" className="h-12 w-full text-base" disabled={pending} onClick={join}>
      {pending ? 'Joining…' : 'Join household'}
    </Button>
  );
}
