import { afterEach, describe, expect, it, vi } from 'vitest';

import { download } from './download';

const answer = (response: Response | Error) =>
  vi.stubGlobal('fetch', async () => {
    if (response instanceof Error) throw response;
    return response;
  });

afterEach(() => vi.unstubAllGlobals());

describe('download', () => {
  it('saves the file under the name that the server gives it', async () => {
    const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } });
    answer(new Response('file', { headers: { 'content-disposition': 'attachment; filename="spencer-income-2026-12-23.xlsx"' } }));
    expect(await download('/api/export/income')).toEqual({ error: null });
    expect(link.download).toBe('spencer-income-2026-12-23.xlsx');
    expect(link.click).toHaveBeenCalledOnce();
  });

  it('says what the server says went wrong', async () => {
    answer(Response.json({ error: { code: 'unauthorized', message: 'Sign in first.' } }, { status: 401 }));
    expect(await download('/api/export/income')).toEqual({ error: 'Sign in first.' });
  });

  it('has words of its own for an answer it can’t read, and for no answer', async () => {
    answer(new Response('<html>502</html>', { status: 502 }));
    expect((await download('/x')).error).toBe('The file couldn’t be made. Try again in a moment.');
    answer(new TypeError('Failed to fetch'));
    expect((await download('/x')).error).toMatch(/connection/);
  });
});
