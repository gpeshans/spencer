import { redirect } from 'next/navigation';

import { NewHouseholdForm } from '@/components/new-household-form';
import { SignOutButton } from '@/components/sign-out-button';
import { Wordmark } from '@/components/wordmark';
import { finishSignIn, getAuthed } from '@/lib/session';
import { countriesByTimeZone, timeZones } from '@/lib/time-zones';

/** Where someone who has just signed up creates their household. */
export default async function WelcomePage() {
  const authed = await getAuthed();
  if (!authed) redirect('/login');
  const status = await finishSignIn(authed);
  if (status === 'member') redirect('/');
  if (status !== 'setup') redirect('/login');

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-8 px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(2.5rem+env(safe-area-inset-top))]">
      <Wordmark className="text-2xl" />
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">Set up your household</h1>
        <p className="text-sm text-muted-foreground">
          It holds your family&apos;s spendings, income and budget. You can change these settings later.
        </p>
      </div>
      <NewHouseholdForm timeZones={timeZones()} countries={countriesByTimeZone()} />
      <div className="flex flex-col items-center text-center">
        <p className="text-xs break-all text-muted-foreground">Signed in as {authed.user.email}</p>
        <SignOutButton>Use another account</SignOutButton>
      </div>
    </main>
  );
}
