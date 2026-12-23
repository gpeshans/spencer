'use client';

import { useSyncExternalStore } from 'react';

import { HouseholdForm } from '@/components/household-form';
import { createHousehold, saveMyHousehold } from '@/lib/actions/households';
import { DEFAULT_SETTINGS, type HouseholdInput, suggestedSettings } from '@/lib/households';

/** Creates the household of someone new, with settings guessed from their browser, or changes the one they have. */
export function HouseholdStep({
  current,
  timeZones,
  countries,
  next,
}: {
  current: HouseholdInput | null;
  timeZones: string[];
  /** The country of each time zone. */
  countries: Record<string, string>;
  next: string;
}) {
  // Only the browser knows these, so the server renders the defaults. Strings,
  // because the snapshot must stay equal between renders.
  const timeZone = useSyncExternalStore(noChanges, browserTimeZone, () => null);
  const languages = useSyncExternalStore(noChanges, browserLanguages, () => '');
  const settings = timeZone === null ? DEFAULT_SETTINGS : suggestedSettings(timeZone, languages.split(','), countries);

  return (
    <HouseholdForm
      // The form keeps its first values, so it starts again with the guess.
      key={timeZone === null ? 'server' : 'browser'}
      initial={current ?? { name: '', ...settings }}
      isNew={current === null}
      timeZones={timeZones}
      onSave={current ? saveMyHousehold : createHousehold}
      next={next}
    />
  );
}

const noChanges = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
const browserLanguages = () => navigator.languages.join(',');
