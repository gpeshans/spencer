import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn(), signOut: vi.fn() }));
const session = vi.hoisted(() => ({ getProfile: vi.fn(), finishSignIn: vi.fn(), isNewOwner: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth }) }));
vi.mock('@/lib/session', () => session);
const jar = vi.hoisted(() => ({ value: undefined as string | undefined, delete: vi.fn() }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (jar.value === undefined ? undefined : { value: jar.value }), delete: jar.delete }),
}));

const { GET } = await import('./route');

/** Where a sign-in that comes back with `query` ends up. */
async function landing(query: string): Promise<string> {
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://spencer.test');
  const response = await GET(new Request(`https://spencer.test/auth/callback?${query}`));
  return response.headers.get('location')!.replace('https://spencer.test', '');
}

beforeEach(() => {
  vi.unstubAllEnvs();
  jar.value = undefined;
  jar.delete.mockReset();
  auth.signOut.mockReset();
  auth.exchangeCodeForSession.mockReset().mockResolvedValue({ error: null });
  session.getProfile.mockReset().mockResolvedValue({ profile: { id: 'u1' } });
  session.finishSignIn.mockReset().mockResolvedValue('refused');
  session.isNewOwner.mockReset().mockResolvedValue(false);
});

describe('GET /auth/callback', () => {
  it('lets a member in, to the page they asked for', async () => {
    expect(await landing('code=c&next=/year')).toBe('/year');
    expect(await landing('code=c&next=//evil.test')).toBe('/');
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('takes someone who was taken off the allow-list to the login page, where they can delete their account', async () => {
    session.getProfile.mockResolvedValue(null);
    expect(await landing('code=c&next=/year')).toBe('/login?error=not_allowed');
    expect(auth.signOut).not.toHaveBeenCalled();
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

  it("has the first person in an admin's new household set it up", async () => {
    session.isNewOwner.mockResolvedValue(true);
    expect(await landing('code=c')).toBe('/welcome');
    // They were after something else.
    expect(await landing('code=c&next=/year')).toBe('/year');

    session.getProfile.mockResolvedValue(null);
    session.finishSignIn.mockResolvedValue('member');
    expect(await landing('code=c')).toBe('/welcome');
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

  describe('after opening an invite link', () => {
    const invite = `/invite/${'a'.repeat(64)}`;

    it.each(['refused', 'setup', 'member'])('goes back to it, still signed in (%s)', async (status) => {
      jar.value = invite;
      session.getProfile.mockResolvedValue(null);
      session.finishSignIn.mockResolvedValue(status);
      expect(await landing('code=c')).toBe(invite);
      expect(auth.signOut).not.toHaveBeenCalled();
      expect(jar.delete).toHaveBeenCalledOnce();
    });

    it('goes back to it as a member too', async () => {
      jar.value = invite;
      expect(await landing('code=c')).toBe(invite);
    });

    it.each(['//evil.test', '/year', `${invite}/../../admin`, `${invite}?x`])('ignores anything else (%s)', async (value) => {
      jar.value = value;
      session.getProfile.mockResolvedValue(null);
      expect(await landing('code=c')).toBe('/login?error=not_allowed');
    });

    it("still reports a sign-in the database couldn't answer", async () => {
      jar.value = invite;
      session.getProfile.mockResolvedValue(null);
      session.finishSignIn.mockResolvedValue(null);
      expect(await landing('code=c')).toBe('/login?error=auth');
    });
  });

  it('reports any other failure as one', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: new Error('expired') });
    expect(await landing('code=c')).toBe('/login?error=auth');
    expect(await landing('error=access_denied')).toBe('/login?error=auth');
  });
});
