'use client';

import { PageTitle } from '@/components/page-title';
import { Button } from '@/components/ui/button';

/** A page that couldn't be made, for example because the database didn't answer. The navigation stays. */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4 px-4 pt-4 pb-6">
      <PageTitle>This page didn’t load</PageTitle>
      <p className="max-w-prose text-sm text-muted-foreground">Nothing you saved is lost. Try again, and if it keeps happening, come back in a few minutes.</p>
      <Button size="lg" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
