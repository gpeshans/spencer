import { redirect } from 'next/navigation';

import { CategoriesProvider } from '@/components/categories-provider';
import { HouseholdProvider } from '@/components/household-provider';
import { getCategories } from '@/lib/categories-data';
import { requireGroupContext } from '@/lib/session';

/** The steps after the household exists, for its owner. */
export default async function SetupLayout({ children }: { children: React.ReactNode }) {
  const { household, isOwner } = await requireGroupContext();
  if (!isOwner) redirect('/');
  const { expense, income } = await getCategories();
  return (
    <HouseholdProvider household={household}>
      <CategoriesProvider expense={expense} income={income}>
        {children}
      </CategoriesProvider>
    </HouseholdProvider>
  );
}
