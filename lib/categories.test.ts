import { describe, expect, it } from 'vitest';

import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES, newCategoryKey, textOn } from './categories';
import { CATEGORY_ICONS } from './category-icons';

// That the database starts a household with the same ones is checked in tests/db/households.test.ts.
describe.each([
  ['expense', DEFAULT_EXPENSE_CATEGORIES],
  ['income', DEFAULT_INCOME_CATEGORIES],
])('the default %s categories', (_, categories) => {
  it('have an icon that the app knows', () => {
    expect(categories.filter(({ iconName }) => !(iconName in CATEGORY_ICONS))).toEqual([]);
  });

  it.each(['key', 'label', 'iconName', 'color'] as const)('never share a %s', (field) => {
    expect(new Set(categories.map((category) => category[field])).size).toBe(categories.length);
  });
});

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

describe('textOn', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const value = parseInt(hex.slice(at, at + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (one: string, other: string) => {
    const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
    return (light + 0.05) / (dark + 0.05);
  };

  it('can be read on any colour that someone picks', () => {
    const steps = ['00', '33', '4b', '66', '7d', '87', '99', 'cc', 'ff'];
    const colors = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
    expect(colors.filter((color) => contrast(textOn(color), color) < 4.5)).toEqual([]);
  });
});
