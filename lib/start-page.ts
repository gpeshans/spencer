import { userAgent } from 'next/server';

/**
 * Whether Spencer opens on the month, to look at the money, rather than on the
 * Add form, to record some of it. Everything but a phone does.
 */
export function opensOnMonth(request: { headers: Headers }): boolean {
  return userAgent(request).device.type !== 'mobile';
}
