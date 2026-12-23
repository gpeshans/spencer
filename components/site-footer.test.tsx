import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SiteFooter } from './site-footer';

const addresses = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map(([, href]) => href);

describe('the footer', () => {
  beforeEach(() => {
    vi.stubEnv('OPERATOR_NAME', 'Ada Example');
    vi.stubEnv('OPERATOR_EMAIL', 'ada@example.test');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('has the copyright line, with this year', () => {
    vi.useFakeTimers({ now: new Date('2027-03-01T12:00:00Z') });
    const html = renderToStaticMarkup(<SiteFooter />);
    expect(html).toContain('© 2027 Spencer - The Family AI Finance Buddy');
    expect(addresses(html)).toEqual([]);
  });

  it('can lead to the terms and the privacy notice', () => {
    expect(addresses(renderToStaticMarkup(<SiteFooter withTerms />))).toEqual(['/terms', '/privacy']);
  });

  it("doesn't lead to pages that this copy doesn't have", () => {
    vi.stubEnv('OPERATOR_NAME', undefined);
    const html = renderToStaticMarkup(<SiteFooter withTerms />);
    expect(html).toContain('Spencer - The Family AI Finance Buddy');
    expect(addresses(html)).toEqual([]);
  });
});
