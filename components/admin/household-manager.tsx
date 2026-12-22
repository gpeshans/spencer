'use client';

import { Pencil, Plus, UserMinus } from 'lucide-react';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { HouseholdForm } from '@/components/household-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { addPerson, removePerson, saveHousehold } from '@/lib/actions/households';
import { DEFAULT_SETTINGS, type AdminHousehold, type HouseholdPerson } from '@/lib/households';
import { send } from '@/lib/send';

export function HouseholdManager({
  households,
  myEmail,
  timeZones,
}: {
  households: AdminHousehold[];
  myEmail: string | null;
  timeZones: string[];
}) {
  // Which household is being edited: its id, 'new', or null.
  const [editing, setEditing] = useState<string | null>(null);
  const done = () => setEditing(null);

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      {editing === 'new' ? (
        <HouseholdForm
          initial={{ name: '', ...DEFAULT_SETTINGS }}
          isNew
          timeZones={timeZones}
          onSave={(values) => saveHousehold(null, values)}
          onSaved={done}
          onCancel={done}
          className="rounded-2xl border p-4 lg:col-span-2 lg:max-w-xl"
        />
      ) : (
        <Button variant="outline" size="lg" className="h-11 tablet:justify-self-start tablet:px-4 lg:col-span-2" onClick={() => setEditing('new')}>
          <Plus /> New household
        </Button>
      )}

      {households.map((household) => (
        <section key={household.id} aria-label={household.name} className="flex min-w-0 flex-col gap-3 rounded-2xl border p-4">
          {editing === household.id ? (
            <HouseholdForm
              initial={household}
              timeZones={timeZones}
              onSave={(values) => saveHousehold(household.id, values)}
              onSaved={done}
              onCancel={done}
            />
          ) : (
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-medium">{household.name}</h2>
                <p className="text-xs text-muted-foreground">
                  {household.currency} · {household.locale} · {household.timeZone}
                </p>
              </div>
              <Button
                size="icon-lg"
                variant="ghost"
                aria-label={`Edit ${household.name}`}
                onClick={() => setEditing(household.id)}
              >
                <Pencil />
              </Button>
            </div>
          )}

          <ul className="flex flex-col divide-y border-t">
            {household.people.map((person) => (
              <Person key={person.email} person={person} isMe={person.email.toLowerCase() === myEmail?.toLowerCase()} />
            ))}
          </ul>
          <AddPerson household={household} />
        </section>
      ))}
    </div>
  );
}

function Person({ person, isMe }: { person: HouseholdPerson; isMe: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const detail = [person.isAdmin && 'Admin', !person.joined && 'Not signed in yet'].filter(Boolean).join(' · ');

  function remove() {
    start(async () => {
      const res = await send(removePerson(person.email));
      if (res.error) toast.error(res.error);
      else toast.success(`${person.email} can no longer sign in`);
    });
  }

  return (
    <li className="flex flex-col gap-2 py-2.5">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">{person.name ?? person.email}</p>
          {person.name && person.name !== person.email && (
            <p className="truncate text-xs text-muted-foreground">{person.email}</p>
          )}
          {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
        </div>
        {isMe ? (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">you</span>
        ) : (
          !confirming && (
            <Button size="icon-lg" variant="ghost" aria-label={`Remove ${person.email}`} onClick={() => setConfirming(true)}>
              <UserMinus />
            </Button>
          )
        )}
      </div>
      {confirming && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-40 flex-1 text-xs text-muted-foreground">
            They lose access right away. What they recorded stays.
          </p>
          <Button size="lg" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button size="lg" variant="destructive" disabled={pending} onClick={remove}>
            {pending ? 'Removing…' : 'Remove'}
          </Button>
        </div>
      )}
    </li>
  );
}

function AddPerson({ household }: { household: AdminHousehold }) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [pending, start] = useTransition();

  function add(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const res = await send(addPerson(household.id, email));
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`${email.trim()} can now sign in`);
      setEmail('');
    });
  }

  return (
    <form onSubmit={add} className="flex gap-2">
      <label htmlFor={id} className="sr-only">
        Google account to add to {household.name}
      </label>
      <Input
        id={id}
        type="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="Google account email"
        autoComplete="off"
        className="h-10"
      />
      <Button type="submit" variant="secondary" className="h-10 px-4" disabled={pending}>
        {pending ? 'Adding…' : 'Add'}
      </Button>
    </form>
  );
}
