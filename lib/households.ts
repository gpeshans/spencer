import { currencyIn } from '@/lib/currencies';
import { LOCALES } from '@/lib/locales';
import { zoneNameNow } from '@/lib/time-zones';

/** What the household screens work with. */

/** The highest that an admin can set the number of households to. */
export const MAX_HOUSEHOLDS = 100_000;

export interface HouseholdPerson {
  email: string;
  name: string | null;
  /** Has signed in at least once. */
  joined: boolean;
  isAdmin: boolean;
}

export interface HouseholdInput {
  name: string;
  currency: string;
  locale: string;
  timeZone: string;
}

export interface AdminHousehold extends HouseholdInput {
  id: string;
  people: HouseholdPerson[];
}

export const DEFAULT_SETTINGS = { currency: 'EUR', locale: 'de-DE', timeZone: 'Europe/Berlin' };

// Countries that don't write 1,234.50 and 22 December, by the format with English
// month names that comes closest to what they do write.
const ENGLISH_FORMATS = [
  ['en-US', 'AS CN FM GU JP KR MH MP PH PR PW TW UM US VI'],
  ['en-CA', 'CA'],
  ['en-IN', 'BD BT IN NP'],
  ['en-CH', 'CH LI'],
  ['en-AT', 'AD AR AT AW AZ BA BE BI BO BR CL CO CY DE DK DZ EC ES FO GL GQ GR HR ID IS IT LA LU LY MA MD ME MK MR NL RO RS RW SI SM SR TN TR UY VA VE VN'],
  ['en-ZA', 'AL AM AO AX BF BG BJ BL BY CD CF CG CI CM CR CV CZ DJ EE FI FR GA GE GF GN GP GW HU KG KZ LT LV MC MF MQ MZ NC NO PF PL PM PT RE RU SE SJ SK SN ST TF TG TJ TL TM UA UZ WF XK YT ZA'],
].flatMap(([locale, countries]) => countries.split(' ').map((country): [string, string] => [country, locale]));
const ENGLISH_FORMAT_IN = new Map(ENGLISH_FORMATS);

/** A first guess for a new household, from its browser's time zone and languages. `countries` is countriesByTimeZone(). */
export function suggestedSettings(
  browserZone: string,
  languages: readonly string[],
  countries: Record<string, string>,
): typeof DEFAULT_SETTINGS {
  const timeZone = zoneNameNow(browserZone);
  const language = likelyLocale(languages[0] ?? '');
  const country = countries[timeZone] ?? language?.region ?? '';
  return {
    currency: currencyIn(country) ?? DEFAULT_SETTINGS.currency,
    locale: suggestedLocale(language, country),
    timeZone: isTimeZone(timeZone) ? timeZone : DEFAULT_SETTINGS.timeZone,
  };
}

function suggestedLocale(language: Intl.Locale | null, country: string): string {
  // English is a common browser language everywhere, so there the country says more.
  const english = ENGLISH_FORMAT_IN.get(country) ?? 'en-GB';
  if (!language || language.language === 'en') return english;
  const inLanguage = LOCALES.filter((locale) => {
    const offered = likelyLocale(locale)!;
    return offered.language === language.language && offered.script === language.script;
  });
  return (
    inLanguage.find((locale) => locale.endsWith(`-${country}`)) ??
    inLanguage.find((locale) => separators(locale) === separators(english)) ??
    inLanguage[0] ??
    english
  );
}

/** A language tag with the script and country it most likely stands for: zh-HK is zh-Hant-HK. Null for nonsense. */
function likelyLocale(tag: string): Intl.Locale | null {
  try {
    return new Intl.Locale(tag.replace(/^(no|nn)\b/, 'nb')).maximize();
  } catch {
    return null;
  }
}

/** ".," for 12.345,60 */
function separators(locale: string): string {
  const parts = new Intl.NumberFormat(locale, { minimumFractionDigits: 2 }).formatToParts(12345.6);
  // French has a narrower space between thousands than other languages.
  return parts.map(({ type, value }) => (type === 'group' || type === 'decimal' ? value : '')).join('').replace(/\s/g, ' ');
}

/** What is wrong with the settings, or null. The database checks them again. */
export function householdProblem(input: HouseholdInput): string | null {
  const name = input.name.trim();
  if (!name) return 'Enter a name';
  if (name.length > 80) return 'Use at most 80 characters for the name';
  if (!isCurrency(input.currency)) return 'Pick a currency';
  if (!isLocale(input.locale)) return 'Pick a number and date format';
  if (!isTimeZone(input.timeZone)) return 'Pick a time zone';
  return null;
}

// Any valid value passes, not just the ones offered: a self-hosted household
// may use another, set in the database, and must stay editable here.
const isCurrency = (code: string) => /^[A-Z]{3}$/.test(code);

function isLocale(tag: string): boolean {
  return /^[a-z]{2,3}(-[A-Z]{2})?$/.test(tag) && Intl.NumberFormat.supportedLocalesOf([tag]).length === 1;
}

function isTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: zone });
    return zone !== '';
  } catch {
    return false;
  }
}
