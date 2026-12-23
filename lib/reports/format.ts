import type { FormatOptions } from 'report-engine/report';

import { formatMoney, formatMoneyShort, type MoneyFormat } from '@/lib/format';

/** How a report writes its values: money as on every other screen. */
export function reportFormat(household: MoneyFormat): FormatOptions {
  return {
    locale: household.locale,
    currency: household.currency,
    formatMoney: (amount, { compact }) => (compact ? formatMoneyShort : formatMoney)(amount, household),
  };
}

// What Geist, the PDF's only typeface, can't draw. On screen, a browser borrows from another font.
const SIGNS_MISSING = new Set('AFN AMD AZN BDT CRC GEL GHS KGS KHR KPW KRW KZT LAK MNT NGN PYG TRY VND'.split(' '));
const LETTERS_MISSING: Record<string, string> = {
  'el-GR': 'en-AT',
  'hi-IN': 'en-IN',
  'ja-JP': 'en-US',
  'ko-KR': 'en-US',
  'zh-CN': 'en-US',
  'zh-TW': 'en-US',
};

/** The same for its PDF, with a currency's code and English dates where the font lacks the characters. */
export function reportPdfFormat({ currency, locale }: MoneyFormat): FormatOptions {
  return reportFormat({ currency, locale: LETTERS_MISSING[locale] ?? locale, isCode: SIGNS_MISSING.has(currency) });
}
