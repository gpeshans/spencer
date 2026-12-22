import { AddSpendingForm } from '@/components/add-spending-form';
import { todayISO } from '@/lib/format';
import { getRecentSpendings } from '@/lib/reports';
import { requireGroupContext } from '@/lib/session';

export default async function AddPage() {
  const { household } = await requireGroupContext();
  const recent = await getRecentSpendings(8);
  const today = todayISO(household.timeZone);
  return <AddSpendingForm recent={recent} today={today} />;
}
