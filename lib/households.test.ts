import { describe, expect, it } from 'vitest';

import { CURRENCIES, currencyIn } from './currencies';
import { DEFAULT_SETTINGS, householdProblem, suggestedSettings } from './households';
import { LOCALES } from './locales';
import { countriesByTimeZone, timeZones } from './time-zones';

const VALID = { name: 'Family', currency: 'EUR', locale: 'de-DE', timeZone: 'Europe/Berlin' };

describe('householdProblem', () => {
  it('accepts everything the screen offers', () => {
    for (const { value: currency } of CURRENCIES) expect(householdProblem({ ...VALID, currency })).toBeNull();
    for (const locale of LOCALES) expect(householdProblem({ ...VALID, locale })).toBeNull();
    for (const timeZone of timeZones()) expect(householdProblem({ ...VALID, timeZone })).toBeNull();
  });

  it('accepts other valid values, set in the database', () => {
    expect(householdProblem({ ...VALID, currency: 'XDR', locale: 'mk-MK', timeZone: 'Europe/Kiev' })).toBeNull();
  });

  it.each([
    [{ name: '  ' }, 'Enter a name'],
    [{ name: 'x'.repeat(81) }, 'Use at most 80 characters for the name'],
    [{ currency: 'euro' }, 'Pick a currency'],
    [{ locale: 'nonsense' }, 'Pick a number and date format'],
    [{ locale: '' }, 'Pick a number and date format'],
    [{ timeZone: 'Mars/Base' }, 'Pick a time zone'],
    [{ timeZone: '' }, 'Pick a time zone'],
  ])('refuses %o', (change, problem) => {
    expect(householdProblem({ ...VALID, ...change })).toBe(problem);
  });
});

describe('suggestedSettings', () => {
  const suggest = (timeZone: string, languages: string[]) => suggestedSettings(timeZone, languages, countriesByTimeZone());

  it.each([
    ['Europe/Berlin', ['de-DE', 'en'], 'EUR', 'de-DE'],
    ['Europe/Vienna', ['de-AT'], 'EUR', 'de-DE'],
    ['Europe/Zurich', ['de-CH'], 'CHF', 'de-CH'],
    ['Europe/Zurich', ['en-US'], 'CHF', 'en-CH'],
    ['Europe/London', ['en-GB'], 'GBP', 'en-GB'],
    ['Europe/Dublin', ['en-IE'], 'EUR', 'en-GB'],
    ['Europe/Paris', ['fr-FR'], 'EUR', 'fr-FR'],
    ['Europe/Paris', ['en-US'], 'EUR', 'en-ZA'],
    // Chrome can't write Macedonian dates, and English says little in Skopje.
    ['Europe/Skopje', ['mk-MK', 'en'], 'MKD', 'en-AT'],
    ['Europe/Skopje', ['en-US'], 'MKD', 'en-AT'],
    ['Europe/Belgrade', ['sr'], 'RSD', 'sr-RS'],
    ['Europe/Belgrade', ['sr-Latn-RS'], 'RSD', 'sr-ME'],
    ['Europe/Oslo', ['no'], 'NOK', 'nb-NO'],
    ['America/New_York', ['en-US'], 'USD', 'en-US'],
    ['America/New_York', ['es-US'], 'USD', 'es-MX'],
    ['America/Toronto', ['en-US'], 'CAD', 'en-CA'],
    ['America/Toronto', ['fr-CA'], 'CAD', 'fr-CA'],
    ['America/Mexico_City', ['es-419'], 'MXN', 'es-MX'],
    ['America/Bogota', ['es-CO'], 'COP', 'es-AR'],
    ['America/Sao_Paulo', ['pt-BR'], 'BRL', 'pt-BR'],
    ['Asia/Hong_Kong', ['zh-HK'], 'HKD', 'zh-TW'],
    ['Asia/Tokyo', ['ja'], 'JPY', 'ja-JP'],
    ['Asia/Bangkok', ['th-TH'], 'THB', 'en-GB'],
  ])('guesses for %s with %o', (timeZone, languages, currency, locale) => {
    const settings = suggest(timeZone, languages);
    expect(settings).toEqual({ currency, locale, timeZone });
    expect(householdProblem({ name: 'Family', ...settings })).toBeNull();
  });

  it('knows a time zone by its old name', () => {
    expect(suggest('Asia/Calcutta', ['en-IN'])).toEqual({ currency: 'INR', locale: 'en-IN', timeZone: 'Asia/Kolkata' });
  });

  it('goes by the language where the time zone says nothing', () => {
    expect(suggest('UTC', ['pl'])).toEqual({ currency: 'PLN', locale: 'pl-PL', timeZone: 'UTC' });
  });

  it('falls back when the browser says nothing useful', () => {
    expect(suggest('', [])).toEqual({ ...DEFAULT_SETTINGS, locale: 'en-GB' });
    expect(suggest('Mars/Base', ['*'])).toEqual({ ...DEFAULT_SETTINGS, locale: 'en-GB' });
  });

  it('writes numbers in English the way each country does', () => {
    const separators = (locale: string) =>
      new Intl.NumberFormat(locale, { style: 'currency', currency: 'CHF', numberingSystem: 'latn' })
        .formatToParts(1234567.5)
        .map(({ type, value }) => (type === 'group' || type === 'decimal' ? value : ''))
        .join('')
        .replace(/\s/g, ' ');
    const different = Object.entries(countriesByTimeZone()).flatMap(([timeZone, country]) => {
      const { language } = new Intl.Locale(`und-${country}`).maximize();
      const { locale } = suggest(timeZone, ['en-US']);
      return separators(locale) === separators(`${language}-${country}`) ? [] : [country];
    });
    expect([...new Set(different)].sort()).toEqual(WRITTEN_OTHERWISE_IN_ENGLISH);
  });

  it('knows a currency for every time zone', () => {
    const countries = new Set(timeZones().map((zone) => countriesByTimeZone()[zone]));
    expect([...countries].filter((country) => !currencyIn(country))).toEqual(['AQ']);
  });
});

/** Where people write numbers in English differently than in the language Intl goes by. */
const WRITTEN_OTHERWISE_IN_ENGLISH = ['BN', 'CF', 'CV', 'LB', 'MU', 'NA', 'SC', 'SN'];
