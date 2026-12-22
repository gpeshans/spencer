import { HouseholdForm } from '@/components/household-form';
import { HouseholdMembers } from '@/components/household-members';
import { InviteLinks } from '@/components/invite-links';
import { saveMyHousehold } from '@/lib/actions/households';
import { getOpenInvites, requireGroupContext } from '@/lib/session';

/** Who is in the household and, for its owner, invites and settings. The database checks who may do what. */
export default async function HouseholdPage() {
  const { group, household, members, profile, isOwner, isAdmin } = await requireGroupContext();
  const invites = isOwner ? await getOpenInvites() : [];
  const day = new Intl.DateTimeFormat(household.locale, { day: 'numeric', month: 'long', timeZone: household.timeZone });

  return (
    <div className="flex flex-col gap-8 px-4 pb-6 pt-4">
      <h1 className="text-xl font-semibold tracking-tight break-words">{group.name}</h1>
      <HouseholdMembers members={members} myId={profile.id} ownerId={group.ownerId} isAdmin={isAdmin} />
      {isOwner && (
        <>
          <InviteLinks open={invites.map(({ id, expires_at }) => ({ id, expires: day.format(new Date(expires_at)) }))} />
          <section aria-labelledby="settings-title" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="settings-title" className="font-medium">
                Settings
              </h2>
              <p className="text-sm text-muted-foreground">They apply to everyone in the household.</p>
            </div>
            <HouseholdForm
              initial={{ name: group.name, ...household }}
              timeZones={Intl.supportedValuesOf('timeZone')}
              onSave={saveMyHousehold}
            />
          </section>
        </>
      )}
    </div>
  );
}
