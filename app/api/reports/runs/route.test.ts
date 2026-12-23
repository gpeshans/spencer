import { beforeEach, describe, expect, it, vi } from 'vitest';

import { problem } from '@/lib/http';

/** What has to be true before a report starts and costs money. The run itself is a stand-in. */

const signedIn = vi.hoisted(() => vi.fn());
const store = vi.hoisted(() => ({ countReport: vi.fn(), insertRun: vi.fn(), recordEvent: vi.fn() }));
const runner = vi.hoisted(() => ({ dailyBudgetLeft: vi.fn(), streamRun: vi.fn() }));
vi.mock('@/lib/session', () => ({ getProfile: vi.fn() }));
vi.mock('@/lib/reports/http', async (original) => ({ ...(await original<object>()), signedIn }));
vi.mock('@/lib/reports/store', () => store);
vi.mock('@/lib/reports/runner', () => runner);
vi.mock('@/lib/reports/engine', () => ({ reportEngine: vi.fn() }));

const { POST } = await import('./route');

const owner = { ownerId: 'nina', groupId: 'novaks' };
const ask = () =>
  POST(
    new Request('https://spencer.test/api/reports/runs', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ request: 'How much did we spend on groceries?' }),
    }),
  );

describe('starting a report', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signedIn.mockResolvedValue({ owner });
    runner.dailyBudgetLeft.mockResolvedValue(true);
    runner.streamRun.mockImplementation(() => new Response('streaming'));
    store.countReport.mockResolvedValue(null);
  });

  it('counts it for the household, then starts it', async () => {
    const response = await ask();
    expect(await response.text()).toBe('streaming');
    expect(store.countReport).toHaveBeenCalledExactlyOnceWith(owner, 5);
    expect(store.insertRun).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ request: 'How much did we spend on groceries?' }), owner);
    expect(store.countReport).toHaveBeenCalledBefore(store.insertRun);
  });

  it('starts nothing once the household has used up its reports, and says so', async () => {
    const message = 'Your household can make 5 reports a day. Try again tomorrow.';
    store.countReport.mockResolvedValue(message);
    const response = await ask();
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: { code: 'rate_limited', message } });
    expect(store.insertRun).not.toHaveBeenCalled();
    expect(runner.streamRun).not.toHaveBeenCalled();
  });

  it('starts nothing when it can’t be counted', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    store.countReport.mockRejectedValue(new Error('the database is away'));
    const response = await ask();
    expect(response.status).toBe(500);
    expect(store.insertRun).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('doesn’t count a report that can’t start because the shared budget is used up', async () => {
    runner.dailyBudgetLeft.mockResolvedValue(false);
    const response = await ask();
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ error: { code: 'budget_exceeded' } });
    expect(store.countReport).not.toHaveBeenCalled();
  });

  it('counts nothing for someone who isn’t signed in', async () => {
    signedIn.mockResolvedValue(problem(401, 'unauthorized', 'Sign in to use reports.'));
    expect((await ask()).status).toBe(401);
    expect(store.countReport).not.toHaveBeenCalled();
  });
});
