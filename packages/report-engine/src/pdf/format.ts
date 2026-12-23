import * as report from '../report/format';

/**
 * Intl writes narrow spaces, which many fonts can't draw: ordinary ones take their
 * place. Between an amount and a currency in letters it's one that can break, as
 * react-pdf may break there anyway, and would add a hyphen: "500 -".
 */
export const drawable = (text: string): string =>
  text
    .replace(/\u2009/g, ' ')
    .replace(/\u202f/g, '\u00a0')
    .replace(/(?<=\d)\u00a0(?=\p{L})/gu, ' ');

export const formatValue: typeof report.formatValue = (...args) => drawable(report.formatValue(...args));
export const formatPeriod: typeof report.formatPeriod = (...args) => drawable(report.formatPeriod(...args));
export const formatNarrative: typeof report.formatNarrative = (...args) => drawable(report.formatNarrative(...args));
