'use client';

import { useRouter } from 'next/navigation';

import { ConfirmDelete } from '@/components/confirm-delete';
import { Button } from '@/components/ui/button';
import { SheetTrigger } from '@/components/ui/sheet';
import { deleteMyHousehold } from '@/lib/actions/account';

/** For someone who is alone in their household. */
export function DeleteHouseholdButton({ household }: { household: string }) {
  const router = useRouter();
  return (
    <ConfirmDelete
      trigger={
        <SheetTrigger render={<Button variant="destructive" size="lg" className="h-11 w-full tablet:w-fit tablet:px-4" />}>
          Delete household
        </SheetTrigger>
      }
      title={`Delete ${household}?`}
      isTyped
      action={deleteMyHousehold}
      done="Household deleted"
      // To set up another one, or to the login page while sign-up is closed.
      onDone={() => router.replace('/welcome')}
    >
      Every spending, the income, the budget and your reports go with it.
    </ConfirmDelete>
  );
}
