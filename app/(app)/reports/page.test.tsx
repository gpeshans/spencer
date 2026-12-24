import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import ReportsPage from './page';

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/lib/session', () => ({ getProfile: async () => null }));
vi.mock('@/lib/reports/store', () => ({ recentRuns: vi.fn() }));
vi.mock('@/lib/reports/presentation', () => ({
  reportPresentation: async () => ({ household: { currency: 'EUR', locale: 'de-DE', timeZone: 'Europe/Berlin' } }),
}));

describe('the reports page', () => {
  it('says that an AI writes the reports before there is anywhere to ask', async () => {
    const html = renderToStaticMarkup(await ReportsPage());
    const ask = html.indexOf('<textarea');
    expect(ask).toBeGreaterThan(0);
    expect(html.slice(0, ask)).toMatch(/\bAI\b/);
  });
});
