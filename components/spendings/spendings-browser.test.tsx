import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { CategoriesProvider } from '@/components/categories-provider';
import { HouseholdProvider } from '@/components/household-provider';
import type { FoundSpendings } from '@/lib/reports';
import { type Person, readView, type SpendingsView } from '@/lib/spendings-view';

import { SpendingsBrowser } from './spendings-browser';

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/components/download-button', () => ({ DownloadButton: ({ address }: { address: string }) => <a data-download={address} /> }));

const household = { currency: 'EUR', locale: 'en-GB', timeZone: 'Europe/Berlin' } as const;
const categories = ['groceries', 'dining'];
const ada = { id: 'u1', name: 'Ada' };
const ben = { id: 'u2', name: 'Ben' };
const spending = {
  id: 's1',
  amount: 12.5,
  category: 'groceries',
  description: 'Bakery',
  spent_on: '2026-12-21',
  user_id: ada.id,
  authorName: ada.name,
} as FoundSpendings['spendings'][number];

function page({ view, count = 1, people = [ada, ben] }: { view?: Partial<SpendingsView>; count?: number; people?: Person[] } = {}) {
  const defaults = readView({}, { categories, members: [] });
  return renderToStaticMarkup(
    <HouseholdProvider household={household}>
      <CategoriesProvider expense={[]} income={[]}>
        <SpendingsBrowser
          view={{ ...defaults, ...view }}
          found={{ spendings: count > 0 ? [spending] : [], count, total: count * 12.5 }}
          categories={categories}
          people={people}
        />
      </CategoriesProvider>
    </HouseholdProvider>,
  );
}

/** What a screen reader says about the order of a column. */
function order(html: string, column: string) {
  const heading = [...html.matchAll(/(<th [^>]*>)<button[^>]*>(\w+)/g)].find(([, , name]) => name === column);
  if (!heading) throw new Error(`No ${column} column to sort by`);
  return /aria-sort="(\w+)"/.exec(heading[1])?.[1];
}
const pageLinks = (html: string) => [...html.matchAll(/href="(\/spendings[^"]*)"/g)].map(([, href]) => href.replaceAll('&amp;', '&'));

describe('the Spendings page', () => {
  it('adds up everything it found, not only what fits on the page', () => {
    const html = page({ count: 1234 });
    expect(html).toContain('€15,425.00');
    expect(html).toContain('1,234 spendings');
    expect(html).toContain('1–50 of 1,234');
  });

  it('counts a single spending as one', () => {
    expect(page()).toContain('1 spending<');
  });

  it.each([
    ['newest', 'Date', 'descending', 'Amount'],
    ['oldest', 'Date', 'ascending', 'Amount'],
    ['highest', 'Amount', 'descending', 'Date'],
    ['lowest', 'Amount', 'ascending', 'Date'],
  ] as const)('says that %s first sorts by %s', (sort, column, direction, other) => {
    const html = page({ view: { sort } });
    expect(order(html, column)).toBe(direction);
    expect(order(html, other)).toBeUndefined();
  });

  it('links to the pages around the open one, and keeps the filters', () => {
    const view = { search: 'bakery', categories: ['groceries'] };
    const to = (n: number) => `/spendings?q=bakery&category=groceries${n > 1 ? `&page=${n}` : ''}`;
    expect(pageLinks(page({ view, count: 120 }))).toEqual([to(2)]);
    expect(pageLinks(page({ view: { ...view, page: 2 }, count: 120 }))).toEqual([to(1), to(3)]);
    expect(pageLinks(page({ view: { ...view, page: 3 }, count: 120 }))).toEqual([to(2)]);
    // Two full pages: there is no third.
    expect(pageLinks(page({ view: { ...view, page: 2 }, count: 100 }))).toEqual([to(1)]);
    // Said to be a link that can't be used, rather than left as loose text.
    expect(page({ view, count: 120 })).toMatch(/<span role="link" aria-disabled="true"[^>]*>(?:<svg.*?<\/svg>)?\s*Previous/);
  });

  it('has no pages to turn when all of it fits on one', () => {
    expect(page({ count: 50 })).not.toContain('Pages of results');
    expect(page({ count: 51 })).toContain('Pages of results');
  });

  it('downloads what it found, on whichever page it is, and nothing where there is nothing', () => {
    const address = (html: string) => /data-download="([^"]*)"/.exec(html)?.[1].replaceAll('&amp;', '&');
    expect(address(page())).toBe('/api/export/spendings');
    expect(address(page({ view: { search: 'bakery', person: ben.id, sort: 'highest', page: 2 }, count: 120 }))).toBe(
      '/api/export/spendings?q=bakery&person=u2&sort=highest',
    );
    expect(address(page({ count: 0 }))).toBeUndefined();
  });

  it('tells an empty household from a search that found nothing', () => {
    expect(page({ count: 0 })).toContain('Nothing here yet');
    const nothingFound = page({ count: 0, view: { search: 'zebra' } });
    expect(nothingFound).toContain('No spending matches all of this.');
    expect(nothingFound).not.toContain('Nothing here yet');
  });

  it('names what is chosen on the buttons and as removable filters', () => {
    const html = page({ view: { from: '2026-12-01', to: '2026-12-31', person: ben.id, min: 20 } });
    expect(html).toContain('aria-label="Dates: December 2026"');
    expect(html).toContain('aria-label="Person: Ben"');
    expect(html).toContain('aria-label="Category: All categories"');
    expect([...html.matchAll(/aria-label="Remove filter: ([^"]*)"/g)].map(([, name]) => name)).toEqual(['December 2026', 'Ben', '€20.00 or more']);
  });

  it('leaves people out where there is only one', () => {
    const html = page({ people: [ada] });
    expect(html).not.toContain('aria-label="Person');
    expect(html).not.toContain('>Person</th>');
    expect(page()).toContain('>Person</th>');
  });
});
