import { redirect } from 'next/navigation';
import { describe, expect, it } from 'vitest';

import { send } from './send';

// Next's own class isn't exported; it is recognised by its name through instanceof.
const { UnrecognizedActionError } = await import('next/dist/client/components/unrecognized-action-error');

describe('send', () => {
  it('passes on what the action answers', async () => {
    await expect(send(Promise.resolve({ error: null, token: 'abc' }))).resolves.toEqual({ error: null, token: 'abc' });
    await expect(send(Promise.resolve({ error: 'Pick a category' }))).resolves.toEqual({ error: 'Pick a category' });
  });

  it('answers with an error when the request fails, instead of throwing', async () => {
    const lost = Promise.reject<{ error: string | null }>(new TypeError('Failed to fetch'));
    await expect(send(lost)).resolves.toEqual({ error: 'That didn’t go through. Check your connection and try again.' });
  });

  it('asks for a reload when the page is older than the server', async () => {
    const outdated = Promise.reject<{ error: string | null }>(new UnrecognizedActionError('not found'));
    await expect(send(outdated)).resolves.toEqual({ error: 'Spencer has been updated. Reload the page, then try again.' });
  });

  it('lets a redirect through', async () => {
    const redirected = (async (): Promise<{ error: string | null }> => redirect('/login'))();
    await expect(send(redirected)).rejects.toMatchObject({ digest: expect.stringContaining('/login') });
  });
});
