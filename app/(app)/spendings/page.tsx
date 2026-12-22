import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { PageTitle } from '@/components/page-title';
import { RefreshOnReturn } from '@/components/refresh-on-return';
import { SpendingsBrowser } from '@/components/spendings/spendings-browser';
import { getCategories } from '@/lib/categories-data';
import { memberName } from '@/lib/members';
import { findSpendings, hasFormerMembers } from '@/lib/reports';
import { requireGroupContext } from '@/lib/session';
import { peopleToFilterBy, readView, SPENDINGS_PER_PAGE, viewHref } from '@/lib/spendings-view';

export const metadata: Metadata = { title: 'Spendings' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Every spending of the household. What to show is in the address (lib/spendings-view.ts). */
export default async function SpendingsPage({ searchParams }: Props) {
  const [params, { members }, { expense }] = await Promise.all([searchParams, requireGroupContext(), getCategories()]);
  // Archived ones last: old spendings may still have them.
  const categories = [...expense.filter((c) => c.active), ...expense.filter((c) => !c.active)].map((c) => c.key);
  const view = readView(params, { categories, members: members.map((m) => m.id) });

  const [found, someoneLeft] = await Promise.all([findSpendings(view), hasFormerMembers()]);
  // Someone deleted the last ones on this page, or it's an old bookmark.
  const lastPage = Math.max(1, Math.ceil(found.count / SPENDINGS_PER_PAGE));
  if (view.page > lastPage) redirect(viewHref({ ...view, page: lastPage }));

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-6">
      <RefreshOnReturn />
      <PageTitle>Spendings</PageTitle>
      <SpendingsBrowser
        view={view}
        found={found}
        categories={categories}
        people={peopleToFilterBy(members.map((m) => ({ id: m.id, name: memberName(m) })), someoneLeft)}
      />
    </div>
  );
}
