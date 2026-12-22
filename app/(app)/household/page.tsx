import { notFound } from 'next/navigation';

import { HouseholdForm } from '@/components/household-form';
import { saveMyHousehold } from '@/lib/actions/households';
import { requireGroupContext } from '@/lib/session';

/** The household's settings, for its owner; the database checks too. */
export default async function HouseholdPage() {
  const { group, household, isOwner } = await requireGroupContext();
  if (!isOwner) notFound();

  return (
    <div className="flex flex-col gap-6 px-4 pb-6 pt-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">Household settings</h1>
        <p className="text-sm text-muted-foreground">They apply to everyone in the household.</p>
      </div>
      <HouseholdForm
        initial={{ name: group.name, ...household }}
        timeZones={Intl.supportedValuesOf('timeZone')}
        onSave={saveMyHousehold}
      />
    </div>
  );
}
