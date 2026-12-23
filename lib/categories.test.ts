import { describe, expect, it } from 'vitest';

import { newCategoryKey } from './categories';

describe('newCategoryKey', () => {
  it.each([
    ['Eating out', 'eating-out'],
    ['  Kids & school! ', 'kids-school'],
    ['Café', 'café'],
    ['Храна 2', 'храна-2'],
    ['किराना', 'किराना'],
    ['🍕', 'category'],
    ['x'.repeat(60), 'x'.repeat(40)],
  ])('makes a key from %s', (name, key) => {
    expect(newCategoryKey(name, [])).toBe(key);
  });

  it('never repeats one, even after the first got another name', () => {
    expect(newCategoryKey('Food', ['food'])).toBe('food-2');
    expect(newCategoryKey('Food', ['food', 'food-2'])).toBe('food-3');
  });
});
