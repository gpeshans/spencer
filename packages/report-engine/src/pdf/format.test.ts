import { describe, expect, it } from 'vitest';

import { formatNarrative, formatPeriod, formatValue } from './format';

const FR = { locale: 'fr-FR', currency: 'XOF' };

describe('formats for paper', () => {
  it('have no narrow spaces, which fonts lack', () => {
    const texts = [
      formatValue(1234567, { kind: 'money' }, FR),
      formatNarrative(['You spent ', { value: 1234567, format: { kind: 'money' } }], FR),
      formatPeriod({ first: '2026-12-15', last: '2027-01-14' }, { locale: 'en-GB' }),
    ];
    expect(texts).toEqual(['1\u00a0234\u00a0567 F\u00a0CFA', 'You spent 1\u00a0234\u00a0567 F\u00a0CFA', '15 Dec 2026 – 14 Jan 2027']);
  });

  it('keep an amount and its sign together', () => {
    expect(formatValue(1234.5, { kind: 'money' }, { locale: 'de-DE', currency: 'EUR' })).toBe('1.234,50\u00a0€');
  });
});
