/**
 * Browsers built into other apps (LinkedIn, Messenger, ...). Google refuses to
 * sign anyone in inside them, so the login page offers a way out.
 */

export interface InAppBrowser {
  /** The app's name, or null for one that doesn't say. */
  app: string | null;
  platform: 'android' | 'ios' | 'other';
}

/** What each app adds to the user agent. Messenger also sends Facebook's tokens, so it goes first. */
const APPS: readonly [RegExp, string][] = [
  [/LinkedInApp/i, 'LinkedIn'],
  [/Messenger|Orca-Android/i, 'Messenger'],
  [/Instagram/i, 'Instagram'],
  [/Barcelona/i, 'Threads'],
  [/FBAN|FBAV|FB_IAB/, 'Facebook'],
  [/TikTok|musical_ly|trill_|BytedanceWebview/i, 'TikTok'],
  [/Twitter for iPhone|TwitterAndroid/i, 'X'],
  [/Snapchat/i, 'Snapchat'],
  [/\[?Pinterest\//i, 'Pinterest'],
];

/** The in-app browser behind a user agent, or null for a real browser. */
export function inAppBrowser(userAgent: string): InAppBrowser | null {
  const app = APPS.find(([token]) => token.test(userAgent))?.[1] ?? null;
  // Android marks every embedded web view. iOS has no such mark: a web view there
  // looks the same as Spencer installed on the home screen, which must not match.
  if (!app && !/Android.*; wv\)/.test(userAgent)) return null;
  const platform = /Android/i.test(userAgent) ? 'android' : /iPhone|iPad|iPod/i.test(userAgent) ? 'ios' : 'other';
  return { app, platform };
}

/** A link that opens an https page in the phone's own browser, or null if there is none. */
export function realBrowserLink(url: string, platform: InAppBrowser['platform']): string | null {
  const rest = url.replace(/^https:\/\//, '');
  if (rest === url) return null;
  if (platform === 'android') {
    return `intent://${rest}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`;
  }
  // Not documented by Apple, and some apps block it: always show the manual way too.
  return platform === 'ios' ? `x-safari-https://${rest}` : null;
}
