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

  it('says whose Spencer this is, and leads to the pages about it', () => {
    vi.useFakeTimers({ now: new Date('2027-03-01T12:00:00Z') });
    const html = renderToStaticMarkup(<SiteFooter />);
    expect(html).toContain('© 2027 Ada Example');
    expect(addresses(html)).toEqual(['/terms', '/privacy', '/contact']);
  });

  it('only adds the contact page where the other two are linked already', () => {
    expect(addresses(renderToStaticMarkup(<SiteFooter onlyContact />))).toEqual(['/contact']);
  });

  it("isn't there where nobody has said who runs this copy", () => {
    vi.stubEnv('OPERATOR_NAME', undefined);
    expect(renderToStaticMarkup(<SiteFooter />)).toBe('');
  });
});
