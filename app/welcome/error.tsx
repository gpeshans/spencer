'use client';

import { PageError } from '@/components/page-error';

export default function SetupError(props: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto max-w-md px-2 pt-10">
      <PageError {...props} />
    </main>
  );
}
