import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { DeleteAccountButton } from '@/components/delete-account-button';
import { HouseholdStep } from '@/components/setup/household-step';
import { SetupScreen } from '@/components/setup/setup-screen';
import { SignOutButton } from '@/components/sign-out-button';
import { finishSignIn, getAuthed, getGroupContext } from '@/lib/session';
import { countriesByTimeZone, timeZones } from '@/lib/time-zones';

export const metadata: Metadata = { title: 'Set up your household' };

/**
 * The setup's first step: someone who has just signed up creates their household.
 * Its owner can come back to it from the steps after.
 */
export default async function WelcomePage() {
  const member = await getGroupContext();
  if (member && !member.isOwner) redirect('/');
  const authed = member ?? (await getAuthed());
  if (!authed) redirect('/login');
  if (!member) {
    const status = await finishSignIn(authed);
    if (status === 'member') redirect('/');
    if (status !== 'setup') redirect('/login');
  }

  return (
    <SetupScreen
      step={1}
      title="Set up your household"
      intro="It holds what your family spends, what comes in and your budget. You can change all of this later."
    >
      <HouseholdStep
        current={member && { name: member.group.name, ...member.household }}
        timeZones={timeZones()}
        countries={countriesByTimeZone()}
        next="/welcome/income"
      />
      <div className="flex flex-col items-center text-center">
        <p className="text-xs break-all text-muted-foreground">Signed in as {authed.user.email}</p>
        <div className="flex flex-wrap justify-center">
          <SignOutButton>Use another account</SignOutButton>
          {!member && <DeleteAccountButton variant="link">Delete this account</DeleteAccountButton>}
        </div>
      </div>
    </SetupScreen>
  );
}
