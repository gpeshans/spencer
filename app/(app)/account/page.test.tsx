import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requireGroupContext } from '@/lib/session';

import AccountPage from './page';

vi.mock('@/lib/session', () => ({ requireGroupContext: vi.fn() }));
vi.mock('@/lib/actions/account', () => ({ deleteAccount: vi.fn() }));

const ada = { id: 'u1', display_name: 'Ada', email: 'ada@example.test', avatar_url: null };
const ben = { ...ada, id: 'u2', display_name: 'Ben', email: 'ben@example.test' };

const page = async (more: Record<string, unknown> = {}) => {
  vi.mocked(requireGroupContext).mockResolvedValue({
    profile: ada,
    group: { id: 'g1', name: 'The Novaks', ownerId: 'u2' },
    members: [ada, ben],
    isOwner: false,
    isAdmin: false,
    ...more,
  } as never);
  return renderToStaticMarkup(await AccountPage());
};
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(?:<svg.*?<\/svg>)?([^<]+)<\/button>/g)].map(([, label]) => label);

describe('the account page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows who is signed in, and has their data as a file', async () => {
    const html = await page();
    expect(html).toContain('ada@example.test');
    expect(buttons(html)).toContain('Download spendings and income');
  });

  it('lets a member go, and says what stays', async () => {
    const html = await page();
    expect(buttons(html)).toContain('Delete account');
    expect(html).toContain('What you recorded stays in The Novaks');
  });

  it('says that the household of someone who is alone in it goes too', async () => {
    const html = await page({ members: [ada], isOwner: true });
    expect(buttons(html)).toContain('Delete account and household');
    expect(html).toContain('the only one in The Novaks');
  });

  it('has an owner hand the household over first', async () => {
    const html = await page({ isOwner: true });
    expect(buttons(html)).toEqual(['Download spendings and income']);
    expect(html).toContain('href="/household"');
  });

  it.each([[[ada]], [[ada, ben]]])('keeps an admin', async (members) => {
    const html = await page({ members, isOwner: true, isAdmin: true });
    expect(buttons(html)).toEqual(['Download spendings and income']);
    expect(html).toContain('an admin of Spencer');
  });
});
