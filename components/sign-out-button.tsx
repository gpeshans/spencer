'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

export function SignOutButton({ to = '/login', children }: { to?: string; children: React.ReactNode }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await createClient().auth.signOut();
    router.push(to);
    router.refresh();
  }

  return (
    <Button variant="link" disabled={pending} onClick={signOut}>
      {pending ? 'Signing out…' : children}
    </Button>
  );
}
