import type { Metadata } from 'next';
import Link from 'next/link';

import { InviteLinks } from '@/components/invite-links';
import { SetupScreen } from '@/components/setup/setup-screen';
import { buttonVariants } from '@/components/ui/button';
import { getOpenInvites, requireGroupContext } from '@/lib/session';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'You’re all set' };

export default async function ReadyPage() {
  const { household } = await requireGroupContext();
  const invites = await getOpenInvites(household);

  return (
    <SetupScreen
      step={4}
      title="You’re all set"
      intro="Note down what you spend as you go. Spencer adds it up and shows how the month is doing."
    >
      <InviteLinks open={invites} isSecondary />
      <Link href="/" className={cn(buttonVariants({ size: 'lg' }), 'h-12 w-full text-base')}>
        Start using Spencer
      </Link>
    </SetupScreen>
  );
}
