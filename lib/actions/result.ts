import 'server-only';

import { revalidatePath } from 'next/cache';

import { LIMIT_REACHED } from '@/lib/limits';

export type Result = { error: string | null };

/** The functions of migrations 0011 to 0013, 0018 and 0021 raise these with a message meant to be read. */
const READABLE = new Set(['22023', '23505', '42501', 'P0002']);

type DatabaseError = { code: string; message: string };

/** What an action answers when the database refuses. Its own words stay in the log: they name tables and rules. */
export function failed(error: DatabaseError): Result {
  if (error.code === LIMIT_REACHED) return { error: error.message };
  console.error('an action failed:', error.code, error.message);
  return { error: 'Something went wrong. Please try again.' };
}

/** What a household action answers, after refreshing every screen if it worked. */
export function resultOf(error: DatabaseError | null): Result {
  if (error) return READABLE.has(error.code) ? { error: error.message } : failed(error);
  // The settings and the members reach every screen through the layout.
  revalidatePath('/', 'layout');
  return { error: null };
}
