import { describe, expect, it } from 'vitest';

import { LOCALE_GROUPS, LOCALES } from './locales';

describe('LOCALES', () => {
  it('are labelled the way they really look', () => {
    for (const { value, label } of LOCALE_GROUPS.flatMap((group): readonly { value: string; label: string }[] => group.locales)) {
      const amount = new Intl.NumberFormat(value, { minimumFractionDigits: 2 }).format(123456.5).replaceAll("'", '’');
      const date = new Intl.DateTimeFormat(value, { day: 'numeric', month: 'long' }).format(new Date(2026, 11, 22));
      expect(label).toContain(`${amount} and ${date}`.replace(/\s/g, ' '));
    }
  });

  it('are listed once, in a form the database takes', () => {
    expect(new Set(LOCALES).size).toBe(LOCALES.length);
    for (const locale of LOCALES) expect(locale).toMatch(/^[a-z]{2,3}-[A-Z]{2}$/);
  });
});
