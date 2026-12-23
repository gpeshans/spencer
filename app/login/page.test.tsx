import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { finishSignIn, getAuthed, getProfile, isSignupOpen } from '@/lib/session';

import LoginPage from './page';

vi.mock('@/lib/session', () => ({
  finishSignIn: vi.fn(),
  getAuthed: vi.fn(),
  getProfile: vi.fn(),
  isSignupOpen: vi.fn(),
}));
const request = vi.hoisted(() => ({ userAgent: '' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'user-agent': request.userAgent }) }));
vi.mock('@/lib/actions/account', () => ({ deleteAccount: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({}),
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT ${to}`);
  }),
}));

vi.mock('@/components/google-sign-in-button', () => ({
  GoogleSignInButton: ({ isChoosingAccount }: { isChoosingAccount?: boolean }) => (
    <button>{isChoosingAccount ? 'Choose a Google account' : 'Continue with Google'}</button>
  ),
}));

const signedIn = { supabase: {}, user: { id: 'u1', email: 'ada@example.test' } };
const page = async (params: { error?: string; deleted?: string } = {}) =>
  renderToStaticMarkup(await LoginPage({ searchParams: Promise.resolve(params) }));

describe('the login page', () => {
  beforeEach(() => {
    request.userAgent = 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0';
    vi.mocked(getAuthed).mockResolvedValue(null);
    vi.mocked(getProfile).mockResolvedValue(null);
    vi.mocked(finishSignIn).mockResolvedValue('refused');
    vi.mocked(isSignupOpen).mockResolvedValue(false);
  });

  it('sends a signed-in member on to the app', async () => {
    vi.mocked(getAuthed).mockResolvedValue(signedIn as never);
    vi.mocked(getProfile).mockResolvedValue({ ...signedIn, profile: { id: 'u1' } } as never);
    await expect(page()).rejects.toThrow('REDIRECT /');
  });

  it('keeps a session whose access was removed here, instead of bouncing it to the app and back', async () => {
    // Signed in, but off the allowed_emails table: RLS hides the profile (0010).
    vi.mocked(getAuthed).mockResolvedValue(signedIn as never);
    const html = await page();
    expect(html).toContain('been invited to Spencer');
    // With only one account signed in, Google would otherwise take that one again.
    expect(html).toContain('Choose a Google account');
    // They still have an account, and nowhere else to delete it.
    expect(html).toContain('Signed in as ada@example.test');
    expect(html).toContain('Sign out');
    expect(html).toContain('Delete this account');
  });

  it('sends someone without a household yet to set one up', async () => {
    vi.mocked(getAuthed).mockResolvedValue(signedIn as never);
    vi.mocked(finishSignIn).mockResolvedValue('setup');
    await expect(page()).rejects.toThrow('REDIRECT /welcome');
  });

  it("doesn't blame the allow-list when the database can't say", async () => {
    vi.mocked(getAuthed).mockResolvedValue(signedIn as never);
    vi.mocked(finishSignIn).mockResolvedValue(null);
    const html = await page();
    expect(html).toContain('Sign-in failed');
    expect(html).not.toContain('been invited to Spencer');
  });

  it('says what Spencer is for, with a reason for each coin of the logo', async () => {
    const html = await page();
    expect(html).toContain('See where your family’s money goes');
    expect(html.match(/<li[^>]*><svg.*?<\/svg>[^<]+<\/li>/g)).toHaveLength(3);
  });

  it('says who can sign in', async () => {
    expect(await page()).toContain('Only people who have been invited');
    vi.mocked(isSignupOpen).mockResolvedValue(true);
    expect(await page()).toContain('set up your household');
  });

  it('ends with the copyright line', async () => {
    expect(await page()).toMatch(/<footer.*Spencer - The Family AI Finance Buddy.*<\/footer>/);
  });

  describe('the terms', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('says what signing in agrees to, and where to read it', async () => {
      vi.stubEnv('OPERATOR_NAME', 'Ada Example');
      vi.stubEnv('OPERATOR_EMAIL', 'ada@example.test');
      const html = await page();
      expect(html).toContain('By continuing, you accept the');
      expect(html).toMatch(/<a [^>]*href="\/terms"[^>]*>Terms of use<\/a>/);
      expect(html).toMatch(/<a [^>]*href="\/privacy"[^>]*>Privacy notice<\/a>/);
    });

    it("aren't mentioned where nobody has said who runs this copy", async () => {
      vi.stubEnv('OPERATOR_NAME', undefined);
      expect(await page()).not.toContain('By continuing');
    });
  });

  it('shows a plain sign-in page when signed out', async () => {
    const html = await page();
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('Delete this account');
    expect(html).not.toContain('Open in browser');
    expect(html).toContain('Continue with Google');
  });

  it('offers a way out of an in-app browser, and keeps the Google button', async () => {
    request.userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [LinkedInApp]/9.30';
    const html = await page();
    expect(html).toContain('work inside LinkedIn');
    expect(html).toContain('Open in browser');
    expect(html).toContain('Continue with Google');
  });

  it('explains a failed sign-in', async () => {
    expect(await page({ error: 'auth' })).toContain('Sign-in failed');
  });

  it('confirms that an account is deleted, but not to someone who has one', async () => {
    expect(await page({ deleted: '' })).toContain('Your account has been deleted.');
    expect(await page()).not.toContain('Your account has been deleted.');
    vi.mocked(getAuthed).mockResolvedValue(signedIn as never);
    expect(await page({ deleted: '' })).not.toContain('Your account has been deleted.');
  });
});
