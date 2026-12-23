import { readdirSync } from 'node:fs';

import { unstable_doesMiddlewareMatch as doesProxyMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { config, proxy } from './proxy';

const runsOn = (url: string) => doesProxyMatch({ config, nextConfig: {}, url });

/** What is served as it is: public/, and the pictures that Next.js finds in app/. */
const FILES = [
  ...readdirSync('public', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.replace(/^public/, '')),
  ...readdirSync('app')
    .filter((name) => /\.(?:png|svg|ico)$/.test(name))
    .map((name) => `/${name}`),
];

describe('the pages the Proxy looks after', () => {
  it('leaves out every file, so that signed-out people get them too', () => {
    expect(FILES).toEqual(expect.arrayContaining(['/icon.svg', '/icon-192.png', '/opengraph-image.png']));
    expect(FILES.filter(runsOn)).toEqual([]);
  });

  it.each(['/', '/login', '/overview', '/api/reports/runs', '/invite/x.png', '/reports/x.svg', '/x.jpg'])('includes %s', (url) => {
    expect(runsOn(url)).toBe(true);
  });
});

describe('its answers', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://supabase.test');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'key');
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['a page for everyone', '/invite/x.png', 200],
    ['the terms', '/terms', 200],
    ['the privacy notice', '/privacy', 200],
    ['the contact page', '/contact', 200],
    ['a page to sign in for', '/overview', 307],
    ['a request from the app', '/api/reports/runs', 401],
  ])('carry the security headers: %s', async (_, path, status) => {
    const { headers, status: answered } = await proxy(new NextRequest(`http://spencer.test${path}`));
    expect(answered).toBe(status);
    expect(headers.get('content-security-policy')).toMatch(/script-src 'self' 'nonce-[^']{16,}'/);
    expect(headers.get('x-frame-options')).toBe('DENY');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
  });
});
