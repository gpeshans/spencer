import path from 'node:path';

// @ts-expect-error -- comes with the PDF renderer, without types
import * as fontkit from 'fontkit';
import { formatPeriod, formatValue, type ValueFormat } from 'report-engine/report';
import { describe, expect, it } from 'vitest';

import { CURRENCIES } from '@/lib/currencies';
import { formatMoney, formatMoneyShort } from '@/lib/format';
import { LOCALES } from '@/lib/locales';

import { reportFormat, reportPdfFormat } from './format';

const money: ValueFormat = { kind: 'money' };

describe('reportFormat', () => {
  it('writes money exactly as the rest of the app does', () => {
    for (const { value: currency } of CURRENCIES) {
      const household = { currency, locale: 'de-DE' };
      for (const amount of [0, 12.5, 1234.567, -80, 2.5e6]) {
        expect(formatValue(amount, money, reportFormat(household))).toBe(formatMoney(amount, household));
        expect(formatValue(amount, money, { ...reportFormat(household), compact: true })).toBe(formatMoneyShort(amount, household));
      }
    }
  });
});

describe('reportPdfFormat', () => {
  it('writes nothing that Geist can’t draw', () => {
    const fonts = ['Regular', 'SemiBold'].map((weight) =>
      fontkit.openSync(path.resolve(`node_modules/geist/dist/fonts/geist-sans/Geist-${weight}.ttf`)),
    );
    const missing = new Set<string>();
    const check = (text: string, from: string) => {
      // The renderer replaces every kind of space by an ordinary one.
      for (const character of text.replace(/\s/g, '')) {
        if (!fonts.every((font) => font.hasGlyphForCodePoint(character.codePointAt(0)))) missing.add(`${character} in ${text}, ${from}`);
      }
    };
    for (const locale of LOCALES) {
      for (const { value: currency } of CURRENCIES) {
        const format = reportPdfFormat({ currency, locale });
        for (const compact of [false, true]) check(formatValue(-1234567.5, money, { ...format, compact }), `${locale}, ${currency}`);
      }
      const format = reportPdfFormat({ currency: 'EUR', locale });
      for (let month = 1; month <= 12; month += 1) {
        const day = `2026-${String(month).padStart(2, '0')}-14`;
        for (const compact of [false, true]) {
          for (const grain of ['day', 'month'] as const) check(formatValue(day, { kind: 'date', grain }, { ...format, compact }), locale);
        }
        check(formatPeriod({ first: day, last: '2027-02-28' }, format), locale);
      }
      for (const hour of ['09', '21']) check(formatValue(`2026-10-14 ${hour}:30:00+02`, { kind: 'timestamp' }, format), locale);
      check(formatValue(12.5, { kind: 'percent' }, format), locale);
    }
    expect([...missing]).toEqual([]);
  });

  it('changes no more than it has to', () => {
    const write = (currency: string, locale: string) =>
      formatValue(1234.5, money, reportPdfFormat({ currency, locale })).replace(/\s/g, ' ');
    expect(write('EUR', 'de-DE')).toBe('1.234,50 €');
    expect(write('UAH', 'uk-UA')).toBe('1 234,50 ₴');
    expect(write('TRY', 'tr-TR')).toBe('TRY 1.234,50');
    expect(write('JPY', 'ja-JP')).toBe('¥1,235');
  });
});
