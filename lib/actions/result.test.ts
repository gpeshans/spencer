import { revalidatePath } from 'next/cache';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { failed, resultOf } from './result';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const refused = { code: '23514', message: 'new row for relation "spendings" violates check constraint "spendings_amount_check"' };

describe('what an action answers', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  afterEach(() => vi.clearAllMocks());

  it.each([['any action', failed], ['a household action', resultOf]])('keeps the database\u2019s own words to the log: %s', (_, answer) => {
    expect(answer(refused)).toEqual({ error: 'Something went wrong. Please try again.' });
    expect(log).toHaveBeenCalledWith(expect.any(String), refused.code, refused.message);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([['any action', failed], ['a household action', resultOf]])('says so when a daily limit is used up: %s', (_, answer) => {
    const message = 'Your household can add 500 entries a day. Try again tomorrow.';
    expect(answer({ code: 'PT429', message })).toEqual({ error: message });
    expect(log).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('passes on what a household function has to say', () => {
    expect(resultOf({ code: '22023', message: 'Give your household a name' })).toEqual({ error: 'Give your household a name' });
  });

  it('refreshes every screen when it worked', () => {
    expect(resultOf(null)).toEqual({ error: null });
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });
});
