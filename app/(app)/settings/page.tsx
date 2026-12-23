import type { Metadata } from 'next';

import { BudgetForm } from '@/components/budget-form';
import { PageTitle } from '@/components/page-title';
import { CategoryManager } from '@/components/settings/category-manager';
import { getBucketTargets, getCategories } from '@/lib/categories-data';
import { getMonthlyIncome } from '@/lib/reports';
import { requireGroupContext } from '@/lib/session';

export const metadata: Metadata = { title: 'Categories & budget' };

export default async function SettingsPage() {
  const { household } = await requireGroupContext();
  const [{ expense, income }, targets, monthlyIncome] = await Promise.all([
    getCategories(),
    getBucketTargets(),
    getMonthlyIncome(household.timeZone),
  ]);

  return (
    <div className="flex flex-col gap-8 px-4 pb-6 pt-4">
      <PageTitle>Categories &amp; budget</PageTitle>

      {/* The long list of expense categories gets a column of its own. */}
      <div className="flex flex-col gap-8 md:grid md:grid-cols-2 md:grid-rows-[auto_1fr] md:items-start lg:gap-x-12">
        <section className="flex min-w-0 flex-col gap-2">
          <h2 className="text-sm font-medium text-muted-foreground">Monthly budget</h2>
          <p className="-mt-1 text-xs text-muted-foreground">
            How you want to split your income between the four buckets.
          </p>
          <div className="rounded-2xl border p-4">
            <BudgetForm initial={targets} income={monthlyIncome} />
          </div>
        </section>

        <div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">
          <CategoryManager kind="expense" categories={expense} />
        </div>
        <div className="min-w-0">
          <CategoryManager kind="income" categories={income} />
        </div>
      </div>
    </div>
  );
}
