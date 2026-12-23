import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { HouseholdManager } from '@/components/admin/household-manager';
import { SignupSwitch } from '@/components/admin/signup-switch';
import { PageTitle } from '@/components/page-title';
import type { HouseholdPerson } from '@/lib/households';
import { requireGroupContext } from '@/lib/session';
import { timeZones } from '@/lib/time-zones';

export const metadata: Metadata = { title: 'Households' };

/** Households and who may sign in to them. For admins; the database checks too. */
export default async function AdminPage() {
  const { supabase, isAdmin, profile } = await requireGroupContext();
  if (!isAdmin) notFound();

  const [{ data, error }, { data: signup, error: signupError }] = await Promise.all([
    supabase.rpc('admin_households'),
    supabase.rpc('admin_signup').single(),
  ]);
  if (error) throw new Error(`Could not load the households: ${error.message}`);
  if (signupError) throw new Error(`Could not load the sign-up settings: ${signupError.message}`);
  const households = data.map(({ time_zone, people, ...household }) => ({
    ...household,
    timeZone: time_zone,
    people: people as unknown as HouseholdPerson[],
  }));

  return (
    <div className="flex flex-col gap-6 px-4 pb-6 pt-4">
      <div className="flex flex-col gap-1">
        <PageTitle>Households</PageTitle>
        <p className="text-sm text-muted-foreground">
          Each household sees only its own spendings and income. You see names, emails and settings here, nothing else.
        </p>
      </div>
      <SignupSwitch open={signup.is_open} households={households.length} max={signup.max_households} />
      <HouseholdManager
        households={households}
        myEmail={profile.email}
        timeZones={timeZones()}
      />
    </div>
  );
}
