import { describe, expect, it } from 'vitest';

import { inAppBrowser, realBrowserLink } from './in-app-browser';

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const WEBVIEW =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36';

describe('inAppBrowser', () => {
  it.each([
    [`${IOS} Mobile/15E148 [LinkedInApp]/9.30.1234`, 'LinkedIn', 'ios'],
    [`${WEBVIEW} [LinkedInApp]/4.1.1000`, 'LinkedIn', 'android'],
    [`${IOS} Mobile/22B83 [FBAN/FBIOS;FBAV/490.0.0.40.108;FBBV/660000000;FBDV/iPhone15,2]`, 'Facebook', 'ios'],
    [`${WEBVIEW.replace('; wv', '')} [FB_IAB/FB4A;FBAV/490.0.0.50.108;]`, 'Facebook', 'android'],
    [`${IOS} Mobile/22B83 [FBAN/MessengerForiOS;FBAV/480.0.0.30.109;FBDV/iPhone15,2]`, 'Messenger', 'ios'],
    [`${WEBVIEW} [FB_IAB/Orca-Android;FBAV/480.0.0.40.108;]`, 'Messenger', 'android'],
    [`${IOS} Mobile/22B83 Instagram 408.0.0.51.78 (iPhone15,2; iOS 18_1; en_GB)`, 'Instagram', 'ios'],
    [WEBVIEW, null, 'android'],
  ])('finds the app in %s', (userAgent, app, platform) => {
    expect(inAppBrowser(userAgent)).toEqual({ app, platform });
  });

  it.each([
    ['Safari on iPhone', `${IOS} Version/18.1 Mobile/15E148 Safari/604.1`],
    ['Chrome on iPhone', `${IOS} CriOS/130.0.6723.90 Mobile/15E148 Safari/604.1`],
    ['Spencer on the iPhone home screen', `${IOS} Mobile/15E148`],
    ['Chrome on Android', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'],
    ['Samsung Internet', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36'],
    ['Firefox on Android', 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0'],
    ['Safari on a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'],
    ['Edge', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0'],
    ['no user agent', ''],
  ])('leaves %s alone', (_name, userAgent) => {
    expect(inAppBrowser(userAgent)).toBeNull();
  });
});

describe('realBrowserLink', () => {
  it('builds the link each phone understands', () => {
    expect(realBrowserLink('https://spencer.test/', 'android')).toBe(
      'intent://spencer.test/#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end',
    );
    expect(realBrowserLink('https://spencer.test/', 'ios')).toBe('x-safari-https://spencer.test/');
  });

  it('has none for a computer or a local address', () => {
    expect(realBrowserLink('https://spencer.test/', 'other')).toBeNull();
    expect(realBrowserLink('http://localhost:3000/', 'ios')).toBeNull();
  });
});
