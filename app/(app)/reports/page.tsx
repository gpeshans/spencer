import type { Metadata } from 'next';
import Link from 'next/link';

import { PageTitle } from '@/components/page-title';
import { NewReport } from '@/components/reports/new-report';
import { StatusBadge } from '@/components/reports/status-badge';
import { formatShortDate } from '@/lib/format';
import { reportPresentation } from '@/lib/reports/presentation';
import { recentRuns } from '@/lib/reports/store';
import { getProfile } from '@/lib/session';
import { reportsConfig } from '@/reports.config';
import model from '@/supabase/reporting/semantic-model.json';

export const metadata: Metadata = { title: 'Reports' };

export default async function ReportsPage() {
  // The (app) layout has already checked the session; this reuses its cached profile.
  const context = await getProfile();
  const [runs, presentation] = await Promise.all([context ? recentRuns(context.supabase, 10) : [], reportPresentation()]);
  const suggestions = model.suggestedReports.map(({ title, request }) => ({ title, request }));

  return (
    <div className="flex max-w-3xl flex-col gap-6 px-4 pb-6 pt-4">
      <div className="flex flex-col gap-1">
        <PageTitle>Reports</PageTitle>
        <p className="text-sm text-muted-foreground">
          Ask a question about your household’s spending and income, and an AI writes a report with charts and tables
          that you can download as a PDF. Your household can make {reportsConfig.limits.reportsPerDay} reports a day.
        </p>
      </div>

      <NewReport suggestions={suggestions} pollMs={reportsConfig.pollMs} presentation={presentation} />

      {runs.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-muted-foreground">Recent</h2>
          <ul className="flex flex-col divide-y rounded-xl ring-1 ring-foreground/10">
            {runs.map((run) => (
              <li key={run.id}>
                <Link href={`/reports/${run.id}`} className="flex flex-col gap-1.5 px-3 py-2.5 hover:bg-muted/50 tablet:flex-row tablet:items-center tablet:gap-3">
                  <span className="line-clamp-2 min-w-0 flex-1 text-sm wrap-anywhere tablet:line-clamp-1">{run.request}</span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className="text-xs text-muted-foreground">{formatShortDate(run.createdAt, presentation.household)}</span>
                    <StatusBadge status={run.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
