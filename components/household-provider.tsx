'use client';

import { createContext, useContext } from 'react';

import type { HouseholdSettings } from '@/types/models';

const HouseholdContext = createContext<HouseholdSettings | null>(null);

export function HouseholdProvider({
  household,
  children,
}: {
  household: HouseholdSettings;
  children: React.ReactNode;
}) {
  return <HouseholdContext.Provider value={household}>{children}</HouseholdContext.Provider>;
}

/** The household's currency, locale and time zone, for client components. */
export function useHousehold(): HouseholdSettings {
  const household = useContext(HouseholdContext);
  if (!household) throw new Error('useHousehold must be used within a HouseholdProvider');
  return household;
}
