import type { Metadata } from 'next';

import { BudgetForm } from '@/components/budget-form';
import { SetupScreen } from '@/components/setup/setup-screen';
import { getBucketTargets } from '@/lib/categories-data';
import { getMonthlyIncome } from '@/lib/reports';
import { requireGroupContext } from '@/lib/session';

export const metadata: Metadata = { title: 'Your monthly budget' };

export default async function BudgetStep() {
  const { household } = await requireGroupContext();
  const [targets, income] = await Promise.all([getBucketTargets(), getMonthlyIncome(household.timeZone)]);

  return (
    <SetupScreen
      step={3}
      title="How do you want to spend it?"
      intro="This is your monthly budget. Every category belongs to one of four buckets, and Spencer shows how each one is doing."
      back="/welcome/income"
      skip="/welcome/ready"
    >
      <BudgetForm initial={targets} income={income} next="/welcome/ready" />
    </SetupScreen>
  );
}
