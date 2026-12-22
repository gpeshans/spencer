'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { isReachable } from '@/lib/reachable';

/** Long enough that switching tabs back and forth doesn't reload every time. */
const STALE_AFTER_MS = 60_000;

/**
 * Loads the page's data again when someone comes back to a tab they left a
 * while ago: a computer's tab stays open for days, while the rest of the
 * household keeps adding spendings. What they typed on the page stays, also
 * when they come back without a connection: then nothing is loaded.
 */
export function RefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    let leftAt = document.hidden ? Date.now() : null;
    const onChange = () => {
      if (document.hidden) {
        leftAt = Date.now();
      } else if (leftAt !== null && Date.now() - leftAt >= STALE_AFTER_MS) {
        void isReachable().then((reachable) => {
          if (reachable) router.refresh();
        });
      }
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [router]);
  return null;
}
