'use client';

import { useRouter } from 'next/navigation';
import { useSyncExternalStore } from 'react';

import { HouseholdForm } from '@/components/household-form';
import { createHousehold } from '@/lib/actions/households';
import { DEFAULT_SETTINGS, suggestedSettings } from '@/lib/households';

/** The first household of someone new, with settings guessed from their browser. */
export function NewHouseholdForm({
  timeZones,
  countries,
}: {
  timeZones: string[];
  /** The country of each time zone. */
  countries: Record<string, string>;
}) {
  const router = useRouter();
  // Only the browser knows these, so the server renders the defaults. Strings,
  // because the snapshot must stay equal between renders.
  const timeZone = useSyncExternalStore(noChanges, browserTimeZone, () => null);
  const languages = useSyncExternalStore(noChanges, browserLanguages, () => '');
  const settings = timeZone === null ? DEFAULT_SETTINGS : suggestedSettings(timeZone, languages.split(','), countries);

  return (
    <HouseholdForm
      // The form keeps its first values, so it starts again with the guess.
      key={timeZone === null ? 'server' : 'browser'}
      initial={{ name: '', ...settings }}
      isNew
      timeZones={timeZones}
      onSave={createHousehold}
      onSaved={() => router.replace('/')}
    />
  );
}

const noChanges = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
const browserLanguages = () => navigator.languages.join(',');
