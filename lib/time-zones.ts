/** Zones that were renamed, by the names that Chrome and Node still give them. */
const RENAMED: Record<string, string> = {
  'Africa/Asmera': 'Africa/Asmara',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'America/Catamarca': 'America/Argentina/Catamarca',
  'America/Coral_Harbour': 'America/Atikokan',
  'America/Cordoba': 'America/Argentina/Cordoba',
  'America/Godthab': 'America/Nuuk',
  'America/Indianapolis': 'America/Indiana/Indianapolis',
  'America/Jujuy': 'America/Argentina/Jujuy',
  'America/Louisville': 'America/Kentucky/Louisville',
  'America/Mendoza': 'America/Argentina/Mendoza',
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Europe/Kiev': 'Europe/Kyiv',
  'Pacific/Enderbury': 'Pacific/Kanton',
  'Pacific/Ponape': 'Pacific/Pohnpei',
  'Pacific/Truk': 'Pacific/Chuuk',
};

/** The name a time zone goes by today. */
export const zoneNameNow = (zone: string): string => RENAMED[zone] ?? zone;

/** Every time zone there is to pick, by name. */
export const timeZones = (): string[] => Intl.supportedValuesOf('timeZone').map(zoneNameNow).sort();

/** Which country each time zone belongs to, as ISO 3166 codes. For the server: not every browser knows. */
export function countriesByTimeZone(): Record<string, string> {
  return (countries ??= Object.fromEntries(
    LETTERS.flatMap((first) =>
      LETTERS.flatMap((second) => {
        // A property until it became a method, so TypeScript knows neither.
        const locale: Intl.Locale & { timeZones?: string[]; getTimeZones?: () => string[] } = new Intl.Locale(`und-${first}${second}`);
        const zones = locale.getTimeZones?.() ?? locale.timeZones ?? [];
        return zones.map((zone) => [zoneNameNow(zone), locale.region!]);
      }),
    ),
  ));
}

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
let countries: Record<string, string> | undefined;
