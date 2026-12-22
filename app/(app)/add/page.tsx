import type { Metadata } from 'next';

import { AddSpendingForm } from '@/components/add-spending-form';
import { RefreshOnReturn } from '@/components/refresh-on-return';
import { todayISO } from '@/lib/format';
import { getRecentSpendings } from '@/lib/reports';
import { requireGroupContext } from '@/lib/session';

export const metadata: Metadata = { title: 'Add spending' };

export default async function AddPage() {
  const { household } = await requireGroupContext();
  const recent = await getRecentSpendings(8);
  return (
    <>
      <RefreshOnReturn />
      <AddSpendingForm recent={recent} today={todayISO(household.timeZone)} />
    </>
  );
}
