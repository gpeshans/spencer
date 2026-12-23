import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deleteAccount, deleteMyHousehold } from './account';

const auth = vi.hoisted(() => ({ signOut: vi.fn() }));
const rpc = vi.hoisted(() => vi.fn());
const session = vi.hoisted(() => ({ getAuthed: vi.fn() }));
vi.mock('@/lib/session', () => session);
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  RedirectType: { replace: 'replace' },
  redirect: (to: string, type: string) => {
    throw new Error(`REDIRECT ${type} ${to}`);
  },
}));

describe('deleting an account or a household', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.getAuthed.mockResolvedValue({ supabase: { rpc, auth } });
    rpc.mockResolvedValue({ error: null });
  });

  it('signs this browser out once the account is gone, and says so on the login page', async () => {
    await expect(deleteAccount()).rejects.toThrow('REDIRECT replace /login?deleted');
    expect(rpc).toHaveBeenCalledWith('delete_account');
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('keeps someone signed in whose account the database keeps, and passes on why', async () => {
    rpc.mockResolvedValue({ error: { code: '22023', message: 'Hand the household over to someone else first' } });
    expect(await deleteAccount()).toEqual({ error: 'Hand the household over to someone else first' });
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('keeps the account when only the household goes', async () => {
    expect(await deleteMyHousehold()).toEqual({ error: null });
    expect(rpc.mock.calls).toEqual([['delete_household']]);
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it.each([deleteAccount, deleteMyHousehold])('does nothing for someone who is signed out', async (action) => {
    session.getAuthed.mockResolvedValue(null);
    expect(await action()).toEqual({ error: 'Not authorized' });
    expect(rpc).not.toHaveBeenCalled();
  });
});
