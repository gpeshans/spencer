import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn(), signOut: vi.fn() }));
const session = vi.hoisted(() => ({ getProfile: vi.fn(), finishSignIn: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth }) }));
vi.mock('@/lib/session', () => session);

const { GET } = await import('./route');

/** Where a sign-in that comes back with `query` ends up. */
async function landing(query: string): Promise<string> {
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://spencer.test');
  const response = await GET(new Request(`https://spencer.test/auth/callback?${query}`));
  return response.headers.get('location')!.replace('https://spencer.test', '');
}

beforeEach(() => {
  vi.unstubAllEnvs();
  auth.signOut.mockReset();
  auth.exchangeCodeForSession.mockReset().mockResolvedValue({ error: null });
  session.getProfile.mockReset().mockResolvedValue({ profile: { id: 'u1' } });
  session.finishSignIn.mockReset().mockResolvedValue('refused');
});

describe('GET /auth/callback', () => {
  it('lets a member in, to the page they asked for', async () => {
    expect(await landing('code=c&next=/year')).toBe('/year');
    expect(await landing('code=c&next=//evil.test')).toBe('/');
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('signs out someone who was taken off the allow-list', async () => {
    session.getProfile.mockResolvedValue(null);
    expect(await landing('code=c')).toBe('/login?error=not_allowed');
    expect(auth.signOut).toHaveBeenCalledOnce();
  });

  it('takes someone new to set up their household, and keeps them signed in', async () => {
    session.getProfile.mockResolvedValue(null);
    session.finishSignIn.mockResolvedValue('setup');
    expect(await landing('code=c&next=/year')).toBe('/welcome');
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('lets in someone who was added after their account was created', async () => {
    session.getProfile.mockResolvedValue(null);
    session.finishSignIn.mockResolvedValue('member');
    expect(await landing('code=c&next=/year')).toBe('/year');
  });

  it("doesn't blame the allow-list when the database can't say", async () => {
    session.getProfile.mockResolvedValue(null);
    session.finishSignIn.mockResolvedValue(null);
    expect(await landing('code=c')).toBe('/login?error=auth');
    expect(auth.signOut).toHaveBeenCalledOnce();
  });

  it("tells someone who was never on it, whose account the database didn't create", async () => {
    const query = new URLSearchParams({
      error: 'server_error',
      error_code: 'unexpected_failure',
      error_description: 'Database error saving new user',
    });
    expect(await landing(query.toString())).toBe('/login?error=not_allowed');
  });

  it('reports any other failure as one', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: new Error('expired') });
    expect(await landing('code=c')).toBe('/login?error=auth');
    expect(await landing('error=access_denied')).toBe('/login?error=auth');
  });
});
