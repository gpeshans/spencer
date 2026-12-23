'use client';

import { ConfirmDelete } from '@/components/confirm-delete';
import { Button } from '@/components/ui/button';
import { SheetTrigger } from '@/components/ui/sheet';
import { deleteAccount } from '@/lib/actions/account';

type Household = { name: string; isAlone: boolean };

function question(household?: Household): { title: string; text: string } {
  if (!household) return { title: 'Delete your account?', text: 'Your name and email address are deleted.' };
  if (household.isAlone) {
    return {
      title: `Delete your account and ${household.name}?`,
      text: 'Every spending, the income, the budget and your reports go too.',
    };
  }
  return {
    title: 'Delete your account?',
    text: `Your name, email address and reports are deleted, and you lose access to ${household.name} right away.`,
  };
}

/** Deletes the account of whoever is signed in, and the household they are in if nobody else is. */
export function DeleteAccountButton({
  household,
  children,
  ...props
}: Pick<React.ComponentProps<typeof Button>, 'variant' | 'size' | 'className'> & {
  household?: Household;
  children: React.ReactNode;
}) {
  const { title, text } = question(household);
  return (
    <ConfirmDelete
      trigger={<SheetTrigger render={<Button variant="destructive" {...props} />}>{children}</SheetTrigger>}
      title={title}
      isTyped={household?.isAlone}
      action={deleteAccount}
    >
      {text}
    </ConfirmDelete>
  );
}
