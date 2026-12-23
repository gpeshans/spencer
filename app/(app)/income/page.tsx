import type { Metadata } from 'next';

import { DownloadButton } from '@/components/download-button';
import { IncomeForm } from '@/components/income-form';
import { PageTitle } from '@/components/page-title';
import { getCurrentIncome } from '@/lib/reports';
import { requireGroupContext } from '@/lib/session';

export const metadata: Metadata = { title: 'Monthly income' };

export default async function IncomePage() {
  const { household } = await requireGroupContext();
  const current = await getCurrentIncome(household.timeZone);

  return (
    <div className="flex max-w-xl flex-col gap-6 px-4 pb-6 pt-4">
      <div className="flex min-h-9 items-center justify-between gap-3 pointer-coarse:min-h-10">
        <PageTitle>Monthly income</PageTitle>
        {Object.keys(current).length > 0 && (
          <DownloadButton address="/api/export/income" size="lg" aria-label="Download the income history">
            Download
          </DownloadButton>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        Set your typical monthly income by category. It applies to this month and future
        months until you change it — past months keep their own figures.
      </p>
      <IncomeForm current={current} />
    </div>
  );
}
