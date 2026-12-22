import 'server-only';

import { revalidatePath } from 'next/cache';

export type Result = { error: string | null };

/** The functions of migrations 0011 to 0013 raise these with a message meant to be read. */
const READABLE = new Set(['22023', '23505', '42501', 'P0002']);

/** What a household action answers, after refreshing every screen if it worked. */
export function resultOf(error: { code: string; message: string } | null): Result {
  if (error) {
    if (READABLE.has(error.code)) return { error: error.message };
    console.error('household action failed:', error.code, error.message);
    return { error: 'Something went wrong. Please try again.' };
  }
  // The settings and the members reach every screen through the layout.
  revalidatePath('/', 'layout');
  return { error: null };
}
