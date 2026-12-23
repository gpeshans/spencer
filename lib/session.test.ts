import { expect, it, vi } from 'vitest';

import { isNewOwner } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));

/** A Supabase client for someone in a household, answering each table with these rows. */
function signIn(tables: Partial<Record<'groups' | 'spendings' | 'income', object[] | null>>) {
  const rows: Record<string, object[] | null> = {
    profiles: [{ id: 'mila', group_id: 'home' }],
    groups: [{ id: 'home', name: 'Home', owner_id: 'mila' }],
    spendings: [],
    income: [],
    ...tables,
  };
  const query = (table: string) => {
    const data = rows[table];
    const answer = Promise.resolve({ data, error: data ? null : { code: '500', message: 'down' } });
    const chain = { select: () => chain, eq: () => chain, order: () => chain, limit: () => answer, then: answer.then.bind(answer) };
    return { ...chain, select: () => ({ ...chain, eq: () => ({ ...chain, single: async () => ({ data: data?.[0] ?? null }) }) }) };
  };
  const client = { auth: { getUser: async () => ({ data: { user: { id: 'mila' } } }) }, from: query, rpc: async () => ({ data: false }) };
  vi.mocked(createClient).mockResolvedValue(client as never);
}

it('tells an owner whose household is still empty from everyone else', async () => {
  signIn({});
  expect(await isNewOwner()).toBe(true);

  signIn({ spendings: [{ id: 1 }] });
  expect(await isNewOwner()).toBe(false);
  signIn({ income: [{ id: 1 }] });
  expect(await isNewOwner()).toBe(false);
  signIn({ groups: [{ id: 'home', name: 'Home', owner_id: 'alex' }] });
  expect(await isNewOwner()).toBe(false);
});

it("doesn't take a failed look for an empty household", async () => {
  signIn({ spendings: null });
  expect(await isNewOwner()).toBe(false);
  signIn({ income: null });
  expect(await isNewOwner()).toBe(false);
});
