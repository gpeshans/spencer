import { describe, expect, it } from 'vitest';

import { isShared } from './members';

describe('isShared', () => {
  const me = { id: 'me' };

  it.each([
    ['one person who recorded everything', [me], ['me', 'me'], false],
    ['one person without anything', [me], [], false],
    ['two people, even if one recorded everything', [me, { id: 'you' }], ['me'], true],
    ['one person and someone who has left', [me], ['me', 'gone'], true],
  ])('%s', (_, members, authors, shared) => {
    expect(isShared(members, authors)).toBe(shared);
  });
});
