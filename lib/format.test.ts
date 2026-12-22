import { describe, expect, it } from 'vitest';

import { formatAmountInput, parseAmount } from './format';

describe('amount inputs', () => {
  it('reads back exactly what it shows', () => {
    for (const amount of [0.05, 4.5, 80, 1234.56, 120000]) {
      expect(parseAmount(formatAmountInput(amount))).toBe(amount);
    }
  });
});
