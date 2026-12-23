import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PHONE_STEPS, SIDEBAR_STEPS } from '@/lib/guide';

import { AppHeader } from './app-header';
import { BottomNav } from './bottom-nav';
import { PeriodSwitcher } from './period-switcher';
import { Sidebar } from './sidebar';

const route = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname, useRouter: () => ({}) }));

const me = { id: 'u1', display_name: 'Ada', email: 'ada@example.test', avatar_url: null, color: null };
const sidebar = (role: { isOwner?: boolean; isAdmin?: boolean } = {}) =>
  renderToStaticMarkup(
    <Sidebar me={me as never} groupName="Home" members={[me as never]} hasTerms isOwner={role.isOwner ?? false} isAdmin={role.isAdmin ?? false} />,
  );

/** Every link as [address, whether it is marked as the page that's open]. */
const links = (html: string) =>
  [...html.matchAll(/<a [^>]*>/g)].map(([tag]) => [/href="([^"]*)"/.exec(tag)![1], tag.includes('aria-current="page"')] as const);
const current = (html: string) => links(html).flatMap(([href, open]) => (open ? [href] : []));

describe('the sidebar', () => {
  beforeEach(() => {
    route.pathname = '/overview';
  });

  it('offers everyone the pages they can use', () => {
    const everyone = ['/overview', '/overview', '/year', '/spendings', '/reports', '/income', '/settings', '/household'];
    expect(links(sidebar()).map(([href]) => href)).toEqual(everyone);
    expect(links(sidebar({ isAdmin: true })).map(([href]) => href)).toEqual([...everyone, '/admin']);
  });

  it('names the household page after what the person can do there', () => {
    expect(sidebar({ isOwner: true })).toContain('Members &amp; household');
    expect(sidebar()).not.toContain('Members &amp; household');
  });

  it('marks the page that is open, also from a page below it', () => {
    expect(current(sidebar())).toEqual(['/overview']);
    route.pathname = '/reports/0190-abc';
    expect(current(sidebar())).toEqual(['/reports']);
  });
});

describe('the bottom bar', () => {
  it.each([
    ['/', '/add'],
    ['/add', '/add'],
    ['/overview', '/overview'],
    ['/year', '/year'],
  ])('on %s marks %s', (pathname, marked) => {
    route.pathname = pathname;
    expect(current(renderToStaticMarkup(<BottomNav />))).toEqual([marked]);
  });

  it('marks nothing on a page it has no button for', () => {
    route.pathname = '/income';
    expect(current(renderToStaticMarkup(<BottomNav />))).toEqual([]);
  });
});

describe('the period switcher', () => {
  it('links to the periods around the one on show', () => {
    const html = renderToStaticMarkup(<PeriodSwitcher title="November 2026" unit="month" previous="/overview?m=2026-10" next="/overview?m=2026-12" />);
    expect(html).toMatch(/<h1[^>]*>November 2026<\/h1>/);
    expect(links(html).map(([href]) => href)).toEqual(['/overview?m=2026-10', '/overview?m=2026-12']);
    expect(html).toContain('aria-label="Previous month"');
    expect(html).toContain('aria-label="Next month"');
  });

  it('has nowhere to go after the current period', () => {
    const html = renderToStaticMarkup(<PeriodSwitcher title="2026" unit="year" previous="/year?y=2025" next={null} />);
    expect(links(html).map(([href]) => href)).toEqual(['/year?y=2025']);
    expect(html).not.toContain('Next year');
  });
});

describe('the guide', () => {
  const phone =
    renderToStaticMarkup(<AppHeader me={me as never} groupName="Home" members={[me as never]} hasTerms isOwner={false} isAdmin={false} />) +
    renderToStaticMarkup(<BottomNav />);

  it.each([
    ['on a phone', PHONE_STEPS, phone],
    ['beside the sidebar', SIDEBAR_STEPS, sidebar()],
  ])('has something to light up for every step %s', (_, steps, html) => {
    for (const { target } of steps) expect(html).toContain(`data-guide="${target}"`);
  });

  it('leaves nothing in the sidebar out', () => {
    const targets = [...sidebar({ isAdmin: true }).matchAll(/data-guide="([^"]*)"/g)].map(([, target]) => target);
    expect(new Set(targets)).toEqual(new Set(SIDEBAR_STEPS.map(({ target }) => target)));
  });
});
