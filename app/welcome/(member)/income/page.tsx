import type { Metadata } from 'next';

import { IncomeForm } from '@/components/income-form';
import { SetupScreen } from '@/components/setup/setup-screen';
import { getCurrentIncome } from '@/lib/reports';
import { requireGroupContext } from '@/lib/session';

export const metadata: Metadata = { title: 'Your monthly income' };

export default async function IncomeStep() {
  const { household } = await requireGroupContext();
  const current = await getCurrentIncome(household.timeZone);

  return (
    <SetupScreen
      step={2}
      title="What comes in each month?"
      intro="Your household’s usual income, after tax. It’s how Spencer knows what’s left of a month. Leave out what doesn’t apply."
      back="/welcome"
      skip="/welcome/budget"
    >
      <IncomeForm current={current} next="/welcome/budget" />
    </SetupScreen>
  );
}
