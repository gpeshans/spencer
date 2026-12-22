/** What the household screens offer, and the shapes they work with. */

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

export const CURRENCIES = [
  { value: 'EUR', label: 'Euro (€)' },
  { value: 'GBP', label: 'British pound (£)' },
  { value: 'MKD', label: 'Macedonian denar (MKD)' },
] as const;

/**
 * Number and date formats. There is no Macedonian (mk-MK) one: Chrome has no
 * data for it, so it would write 1,234.50 where the server wrote 1.234,50. For
 * those separators with English month names, en-AT works everywhere.
 */
export const LOCALES = [
  { value: 'de-DE', label: '1.234,50 · 22. Dezember' },
  { value: 'en-AT', label: '1.234,50 · 22 December' },
  { value: 'en-GB', label: '1,234.50 · 22 December' },
] as const;

export const DEFAULT_SETTINGS = { currency: 'EUR', locale: 'de-DE', timeZone: 'Europe/Berlin' };

const UK_TIME_ZONES = new Set(['Europe/London', 'Europe/Belfast', 'GB']);

/** A first guess for a new household, from its browser's time zone and languages. */
export function suggestedSettings(timeZone: string, languages: readonly string[]): typeof DEFAULT_SETTINGS {
  const currency = timeZone === 'Europe/Skopje' ? 'MKD' : UK_TIME_ZONES.has(timeZone) ? 'GBP' : 'EUR';
  const language = languages[0]?.toLowerCase().split('-')[0];
  // English is a common browser language everywhere, so it says little in Skopje.
  const locale = language === 'de' ? 'de-DE' : language === 'en' && currency !== 'MKD' ? 'en-GB' : 'en-AT';
  return { currency, locale, timeZone: isTimeZone(timeZone) ? timeZone : DEFAULT_SETTINGS.timeZone };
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
