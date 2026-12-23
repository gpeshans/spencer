import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAuthed, getGroupContext, getInvite } from '@/lib/session';

import InvitePage from './page';

vi.mock('@/lib/session', () => ({ getAuthed: vi.fn(), getGroupContext: vi.fn(), getInvite: vi.fn() }));
vi.mock('@/lib/actions/members', () => ({ acceptInvite: vi.fn() }));
const request = vi.hoisted(() => ({ userAgent: '' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'user-agent': request.userAgent }) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({}),
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT ${to}`);
  }),
}));

vi.mock('@/components/google-sign-in-button', () => ({
  GoogleSignInButton: ({ next, isChoosingAccount }: { next?: string; isChoosingAccount?: boolean }) => (
    <button data-next={next}>{isChoosingAccount ? 'Continue with Google, choosing an account' : 'Continue with Google'}</button>
  ),
}));

const page = async () =>
  renderToStaticMarkup(await InvitePage({ params: Promise.resolve({ token: 'a'.repeat(64) }) }));

describe('the invite page', () => {
  beforeEach(() => {
    request.userAgent = 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0';
    vi.mocked(getInvite).mockResolvedValue({ id: 'g1', name: 'The Novaks' });
    vi.mocked(getAuthed).mockResolvedValue(null);
    vi.mocked(getGroupContext).mockResolvedValue(null);
  });

  it('asks someone signed out to sign in first', async () => {
    const html = await page();
    expect(html).toContain('invited to join The Novaks');
    // The account they pick is the one that joins, and it stays in that household.
    expect(html).toContain(`data-next="/invite/${'a'.repeat(64)}">Continue with Google, choosing an account`);
    expect(html).not.toContain('Join household');
    expect(html).not.toContain('Open in browser');
  });

  it("offers a way out of another app's browser", async () => {
    request.userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [LinkedInApp]/9.30';
    expect(await page()).toContain('Open in browser');
  });

  it('lets someone signed in choose to join, and shows which account they use', async () => {
    vi.mocked(getAuthed).mockResolvedValue({ user: { email: 'nina@example.test' } } as never);
    const html = await page();
    expect(html).toContain('Join household');
    expect(html).toContain('nina@example.test');
  });

  it('explains that a member of another household must leave it first', async () => {
    vi.mocked(getGroupContext).mockResolvedValue({ group: { id: 'g2', name: 'The Smiths' } } as never);
    const html = await page();
    expect(html).toContain('already belong to The Smiths');
    expect(html).not.toContain('Join household');
  });

  it('sends someone who is already in it to the app', async () => {
    vi.mocked(getGroupContext).mockResolvedValue({ group: { id: 'g1', name: 'The Novaks' } } as never);
    await expect(page()).rejects.toThrow('REDIRECT /');
  });

  it('says when a link no longer works', async () => {
    vi.mocked(getInvite).mockResolvedValue(null);
    const html = await page();
    expect(html).toContain('no longer works');
    expect(html).not.toContain('Continue with Google');
  });
});
