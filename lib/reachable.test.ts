import { afterEach, describe, expect, it, vi } from 'vitest';

import { isReachable } from './reachable';

describe('isReachable', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is true once the server answers', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null)));
    await expect(isReachable()).resolves.toBe(true);
  });

  it('is false without a connection', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(isReachable()).resolves.toBe(false);
  });
});
