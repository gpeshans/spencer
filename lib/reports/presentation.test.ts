import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/categories-data', () => ({
  getCategories: async () => ({
    expense: [
      { key: 'groceries', label: 'Groceries', color: '#2f9e44' },
      { key: 'odd', label: 'Odd', color: 'red; } body { display: none' },
    ],
    income: [{ key: 'salary', label: 'Salary', color: '#1c7ed6' }],
  }),
}));

vi.mock('@/lib/session', () => ({
  getGroupContext: async () => ({
    household: { currency: 'MKD', locale: 'de-DE', timeZone: 'Europe/Berlin' },
    members: [
      { id: 'a', display_name: 'Ada', email: 'ada@example.com', avatar_url: null },
      { id: 'n', display_name: null, email: 'nameless@example.com', avatar_url: null },
      { id: 'b', display_name: 'Bob', email: 'bob@example.com', avatar_url: null },
    ],
  }),
}));

const { reportPresentation, reportStyles, reportVocabulary } = await import('./presentation');

describe('reportStyles', () => {
  it("gives values Spencer's own labels and colours", async () => {
    const styles = await reportStyles();
    // A colour that isn't hex never reaches a chart's style sheet.
    expect(styles.category).toEqual({ Groceries: { color: '#2f9e44' } });
    expect(styles.income_category).toEqual({ Salary: { color: '#1c7ed6' } });
    expect(styles.bucket).toMatchObject({
      Needs: { color: '#1971c2' },
      Wants: { color: '#e09a00' },
      Investments: { color: '#12a177' },
      Savings: { color: '#e24a2b' },
    });
    // Slots by join order, as on the member charts; a member without a display name has none to match.
    expect(styles.member).toEqual({ Ada: { color: '#ae3ec9' }, Bob: { color: '#d6336c' } });
  });
});

it('leaves the buckets of older reports the names they were written with', async () => {
  const { bucket } = await reportStyles();
  expect(bucket!.savings).toEqual({ label: 'Savings & Investments', color: bucket!.Investments!.color });
  expect(bucket!.emergency).toEqual({ label: 'Emergency', color: bucket!.Savings!.color });
});

describe('reportVocabulary', () => {
  it('carries the units a report formats by, as plain data', () => {
    const vocabulary = reportVocabulary();
    const amount = vocabulary.relations.find((relation) => relation.name === 'reporting.spendings')?.columns.find((column) => column.name === 'amount');
    expect(amount).toEqual({ name: 'amount', kind: 'number', unit: 'currency' });
    expect(vocabulary.metrics.find((metric) => metric.name === 'spend')?.unit).toBe('currency');
    expect(JSON.parse(JSON.stringify(vocabulary))).toEqual(vocabulary);
  });
});

describe('money in reports', () => {
  it("is in the household's own currency", async () => {
    expect((await reportPresentation()).household.currency).toBe('MKD');
  });
});
