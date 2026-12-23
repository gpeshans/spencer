import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import LegalLayout from './layout';
import PrivacyPage from './privacy/page';
import TermsPage from './terms/page';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT FOUND');
  },
}));

beforeEach(() => {
  vi.stubEnv('OPERATOR_NAME', 'Ada Example');
  vi.stubEnv('OPERATOR_EMAIL', 'ada@example.test');
  vi.stubEnv('OPERATOR_ADDRESS', 'Example Street 1, 12345 Exampletown');
});
afterEach(() => vi.unstubAllEnvs());

describe.each([
  ['the terms', TermsPage, '/privacy'],
  ['the privacy notice', PrivacyPage, '/terms'],
])('%s', (_, Page, other) => {
  it('says who runs this copy and how to reach them', () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain('Ada Example, Example Street 1, 12345 Exampletown');
    expect(html).toContain('href="mailto:ada@example.test"');
  });

  it('can do without an address', () => {
    vi.stubEnv('OPERATOR_ADDRESS', undefined);
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain('Ada Example');
    expect(html).not.toMatch(/Ada Example,|null|undefined/);
  });

  it('leads to the other one, and starts with the day it last changed', () => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain(`href="${other}"`);
    expect(html).toMatch(/Last changed on <time dateTime="(\d{4}-\d\d-\d\d)">\d{1,2} [A-Z][a-z]+ \d{4}<\/time>/);
  });

  it("doesn't exist where nobody has said who runs this copy", () => {
    vi.stubEnv('OPERATOR_EMAIL', undefined);
    expect(() => renderToStaticMarkup(<Page />)).toThrow('NOT FOUND');
  });
});

it('both lead to each other in the footer', () => {
  const html = renderToStaticMarkup(<LegalLayout>text</LegalLayout>);
  const footer = html.slice(html.indexOf('<footer'));
  for (const href of ['/terms', '/privacy']) expect(footer).toContain(`href="${href}"`);
});
