import { describe, expect, it } from 'vitest';

import { countriesByTimeZone, timeZones, zoneNameNow } from './time-zones';

describe('time zones', () => {
  it('go by the names they have now', () => {
    const zones = timeZones();
    for (const zone of ['Europe/Kyiv', 'Asia/Kolkata', 'America/Argentina/Buenos_Aires']) expect(zones).toContain(zone);
    expect(zones).not.toContain('Europe/Kiev');
    expect(new Set(zones).size).toBe(zones.length);
    expect(zoneNameNow('Europe/Kiev')).toBe('Europe/Kyiv');
    expect(zoneNameNow('Europe/Skopje')).toBe('Europe/Skopje');
    // The new names have to work as well as the old ones.
    for (const timeZone of zones) expect(() => new Intl.DateTimeFormat('en', { timeZone })).not.toThrow();
  });

  it('each belong to a country', () => {
    const countries = countriesByTimeZone();
    expect(timeZones().filter((zone) => !/^[A-Z]{2}$/.test(countries[zone]))).toEqual([]);
    expect(countries).toMatchObject({ 'Europe/Skopje': 'MK', 'Europe/London': 'GB', 'Europe/Kyiv': 'UA', 'Asia/Kolkata': 'IN', 'America/New_York': 'US' });
  });
});
