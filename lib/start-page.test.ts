import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { updateSession } from '@/lib/supabase/proxy-session';
import { proxy } from '@/proxy';

vi.mock('@/lib/supabase/proxy-session', () => ({ updateSession: vi.fn(async () => NextResponse.next()) }));

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)';

async function open(path: string, userAgent?: string) {
  const headers = userAgent === undefined ? undefined : { 'user-agent': userAgent };
  const response = await proxy(new NextRequest(`https://spencer.test${path}`, { headers }));
  return response.headers.get('location');
}

describe('the page Spencer opens on', () => {
  beforeEach(() => vi.mocked(updateSession).mockClear());

  it.each([
    ['Safari on an iPhone', `${IPHONE} Version/18.1 Mobile/15E148 Safari/604.1`],
    ['the app on an iPhone home screen', `${IPHONE} Mobile/15E148`],
    ['Chrome on Android', `Mozilla/5.0 (Linux; Android 10; K) ${WEBKIT} Chrome/131.0.0.0 Mobile Safari/537.36`],
    ['Firefox on Android', 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0'],
    ['Samsung Internet', `Mozilla/5.0 (Linux; Android 10; K) ${WEBKIT} SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36`],
  ])('is the Add form in %s', async (_name, userAgent) => {
    expect(await open('/', userAgent)).toBeNull();
    expect(updateSession).toHaveBeenCalledOnce();
  });

  it.each([
    ['Chrome on a Mac', `${MAC} ${WEBKIT} Chrome/131.0.0.0 Safari/537.36`],
    ['Edge on Windows', `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0`],
    ['Safari on an iPad, which says it is a Mac', `${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15`],
    ['Chrome on an Android tablet', `Mozilla/5.0 (Linux; Android 14; SM-X700) ${WEBKIT} Chrome/131.0.0.0 Safari/537.36`],
    ['a browser that sends no name', undefined],
  ])('is the month in %s', async (_name, userAgent) => {
    expect(await open('/', userAgent)).toBe('https://spencer.test/overview');
  });

  it('stays the one that was asked for on every other address', async () => {
    expect(await open('/add', `${MAC} ${WEBKIT} Chrome/131.0.0.0 Safari/537.36`)).toBeNull();
    expect(updateSession).toHaveBeenCalledOnce();
  });
});
