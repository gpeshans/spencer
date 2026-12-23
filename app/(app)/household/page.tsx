import type { Metadata } from 'next';

import { DeleteHouseholdButton } from '@/components/delete-household-button';
import { HouseholdForm } from '@/components/household-form';
import { HouseholdMembers } from '@/components/household-members';
import { InviteLinks } from '@/components/invite-links';
import { PageTitle } from '@/components/page-title';
import { saveMyHousehold } from '@/lib/actions/households';
import { getOpenInvites, requireGroupContext } from '@/lib/session';
import { timeZones } from '@/lib/time-zones';

export const metadata: Metadata = { title: 'Members' };

/** Who is in the household and, for its owner, invites and settings. The database checks who may do what. */
export default async function HouseholdPage() {
  const { group, household, members, profile, isOwner, isAdmin } = await requireGroupContext();
  const invites = isOwner ? await getOpenInvites(household) : [];

  return (
    <div className="flex flex-col gap-8 px-4 pb-6 pt-4">
      <PageTitle className="break-words">{group.name}</PageTitle>
      <div className="flex flex-col gap-8 md:grid md:grid-cols-2 md:items-start lg:gap-x-12">
        <div className="flex min-w-0 flex-col gap-8">
          <HouseholdMembers members={members} myId={profile.id} ownerId={group.ownerId} isAdmin={isAdmin} />
          {isOwner && <InviteLinks open={invites} />}
        </div>
        {isOwner && (
          <section aria-labelledby="settings-title" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="settings-title" className="font-medium">
                Settings
              </h2>
              <p className="text-sm text-muted-foreground">They apply to everyone in the household.</p>
            </div>
            <HouseholdForm
              initial={{ name: group.name, ...household }}
              timeZones={timeZones()}
              onSave={saveMyHousehold}
            />
          </section>
        )}
      </div>
      {isOwner && members.length === 1 && !isAdmin && (
        <section aria-labelledby="delete-title" className="flex flex-col items-start gap-3 border-t pt-8">
          <div className="flex flex-col gap-1">
            <h2 id="delete-title" className="font-medium">
              Delete household
            </h2>
            <p className="text-sm text-pretty text-muted-foreground">
              Everything in it goes too. You keep your account, so you can still join another household.
            </p>
          </div>
          <DeleteHouseholdButton household={group.name} />
        </section>
      )}
    </div>
  );
}
