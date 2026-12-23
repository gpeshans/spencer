'use client';

import { useSyncExternalStore } from 'react';

/** The `wide:` breakpoint of app/globals.css. */
const WIDE = '(min-width: 50rem)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * Whether there is room for tables, for what styles can't decide: how a page
 * behaves. False until the page has started, so whatever has to look right from
 * the first moment goes by the `wide:` classes.
 */
export function useIsWide(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}
