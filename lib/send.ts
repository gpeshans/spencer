import { unstable_isUnrecognizedActionError, unstable_rethrow } from 'next/navigation';

/** A failed request, in the shape of an action's own answer. */
type Failed<T> = { error: string } & { [K in Exclude<keyof T, 'error'>]?: undefined };

/**
 * Waits for a server action, and turns a request that didn't get through into an
 * error to show, like the ones the action itself answers with. Left uncaught, it
 * replaces the whole page, and everything someone had typed is gone.
 */
export async function send<T extends { error: string | null }>(action: Promise<T>): Promise<T | Failed<T>> {
  try {
    return await action;
  } catch (error) {
    // Next moves redirects around as errors.
    unstable_rethrow(error);
    return {
      error: unstable_isUnrecognizedActionError(error)
        ? // The page was opened before the last deployment.
          'Spencer has been updated. Reload the page, then try again.'
        : 'That didn’t go through. Check your connection and try again.',
    } as Failed<T>;
  }
}
