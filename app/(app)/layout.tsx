import { redirect } from 'next/navigation';

import { AppHeader } from '@/components/app-header';
import { BottomNav } from '@/components/bottom-nav';
import { CategoriesProvider } from '@/components/categories-provider';
import { GuideProvider } from '@/components/guide';
import { HouseholdProvider } from '@/components/household-provider';
import { Sidebar } from '@/components/sidebar';
import { getCategories } from '@/lib/categories-data';
import { GUIDE_SEEN } from '@/lib/guide';
import { getOperator } from '@/lib/operator';
import { getGroupContext } from '@/lib/session';

// The real auth + allow-list boundary: every page under (app) renders
// through this server guard.
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getGroupContext();
  if (!ctx) redirect('/login');

  // Load the group's editable categories once and hand them to the client
  // provider, so every screen resolves category label/icon/color/bucket from one
  // source (kept serializable — icons are resolved from names client-side).
  const { expense, income } = await getCategories();
  const profile = {
    me: ctx.profile,
    groupName: ctx.group.name,
    members: ctx.members,
    isOwner: ctx.isOwner,
    isAdmin: ctx.isAdmin,
    hasTerms: getOperator() !== null,
  };

  return (
    <HouseholdProvider household={ctx.household}>
      <CategoriesProvider expense={expense} income={income}>
        <a
          href="#content"
          className="fixed top-2 left-2 z-[70] rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground not-focus:sr-only"
        >
          Skip to content
        </a>
        <GuideProvider isNew={!ctx.user.user_metadata[GUIDE_SEEN]}>
          {/* One of two: the header and bottom bar on a phone, the sidebar on anything wider. */}
          <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col tablet:max-w-none tablet:flex-row">
            <AppHeader {...profile} />
            <Sidebar {...profile} />
            <div className="min-w-0 flex-1 tablet:pr-[env(safe-area-inset-right)]">
              <main
                id="content"
                tabIndex={-1}
                className="mx-auto w-full max-w-6xl pb-[calc(4rem+env(safe-area-inset-bottom))] outline-none tablet:px-2 tablet:pt-2 tablet:pb-8 lg:px-6 lg:pt-4"
              >
                {children}
              </main>
            </div>
          </div>
          <BottomNav />
        </GuideProvider>
      </CategoriesProvider>
    </HouseholdProvider>
  );
}
