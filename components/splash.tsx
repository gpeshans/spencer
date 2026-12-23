import { preload } from 'react-dom';

import { BRAND_COLORS } from '@/lib/brand';

import house from './house.svg';
import name from './wordmark.svg';

/** In milliseconds. The picture stays until the page is ready, within these limits. */
const LEAST = 600;
const MOST = 5000;

const INSTALLED = '(display-mode: standalone)';

/**
 * Covers the page with the family's house while the installed app starts, once
 * per window. A browser tab never shows it, and neither do the login and invite
 * screens, which have the house themselves. `.splash` in globals.css draws it.
 */
export function Splash({ nonce }: { nonce?: string }) {
  for (const picture of [house, name]) preload(picture.src, { as: 'image', media: INSTALLED });
  return (
    <>
      <div aria-hidden="true" className="splash" />
      <script
        nonce={nonce}
        // Browsers hide the nonce from the page, so React can't find the one it sent.
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: `(${showSplash})(${JSON.stringify({ installed: INSTALLED, least: LEAST, most: MOST, color: BRAND_COLORS.forest })})`,
        }}
      />
    </>
  );
}

/**
 * Runs in the browser before the first paint. It is sent as text, so it can't
 * use anything from outside itself.
 */
export function showSplash({ installed, least, most, color }: { installed: string; least: number; most: number; color: string }) {
  try {
    if (!matchMedia(installed).matches || sessionStorage.getItem('splash')) return;
    sessionStorage.setItem('splash', 'shown');
  } catch {
    // Storage is blocked: better no splash than one on every page.
    return;
  }

  // The first theme colour counts, so the bar above the page goes with the picture.
  const bar = document.createElement('meta');
  bar.name = 'theme-color';
  bar.content = color;
  document.head.prepend(bar);
  const root = document.documentElement;
  root.dataset.splash = 'shown';

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const ready = new Promise((resolve) => addEventListener('load', resolve));
  const painted = new Promise((resolve) => requestAnimationFrame(resolve));
  // iPhones and iPads have shown the same picture while the page was loading.
  const seen = painted.then(() => wait('standalone' in navigator ? 0 : least));
  void Promise.race([Promise.all([ready, seen]), wait(most)]).then(async () => {
    bar.remove();
    root.dataset.splash = 'leaving';
    // As long as the way out in globals.css takes.
    await wait(700);
    delete root.dataset.splash;
  });
}
