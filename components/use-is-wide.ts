'use client';

import { useSyncExternalStore } from 'react';

/** The `wide:` and `tablet:` breakpoints of app/globals.css. */
const WIDE = '(min-width: 50rem)';
const TABLET = '(min-width: 37.5rem)';

/** Whether a media query matches. False until the page has started. */
function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * Whether there is room for tables, for what styles can't decide: how a page
 * behaves. False until the page has started, so whatever has to look right from
 * the first moment goes by the `wide:` classes.
 */
export function useIsWide(): boolean {
  return useMedia(WIDE);
}

/** Whether the sidebar is there, and not the phone's header and bottom bar. False until the page has started. */
export function useHasSidebar(): boolean {
  return useMedia(TABLET);
}
