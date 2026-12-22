/**
 * iPhone screens, in CSS pixels, that get their own splash image. iOS shows one
 * only when it matches the screen exactly; other phones start on a plain
 * background. Android builds its splash from the manifest instead.
 */
export const SPLASH_SCREENS = [
  { width: 375, height: 667, ratio: 2 }, // SE, 8
  { width: 375, height: 812, ratio: 3 }, // X, XS, 11 Pro, 12 and 13 mini
  { width: 414, height: 896, ratio: 2 }, // XR, 11
  { width: 414, height: 896, ratio: 3 }, // XS Max, 11 Pro Max
  { width: 390, height: 844, ratio: 3 }, // 12, 13, 14, 16e
  { width: 428, height: 926, ratio: 3 }, // 12 and 13 Pro Max, 14 Plus
  { width: 393, height: 852, ratio: 3 }, // 14 Pro, 15, 16
  { width: 430, height: 932, ratio: 3 }, // 14 Pro Max, 15 and 16 Plus
  { width: 402, height: 874, ratio: 3 }, // 16 Pro, 17
  { width: 420, height: 912, ratio: 3 }, // Air
  { width: 440, height: 956, ratio: 3 }, // 16 and 17 Pro Max
] as const;

export type SplashScreen = (typeof SPLASH_SCREENS)[number];

export function splashFile({ width, height, ratio }: SplashScreen): string {
  return `/splash/${width * ratio}x${height * ratio}.png`;
}

/** For `metadata.appleWebApp.startupImage`. The app is portrait-only. */
export const STARTUP_IMAGES = SPLASH_SCREENS.map((screen) => ({
  url: splashFile(screen),
  media:
    `(device-width: ${screen.width}px) and (device-height: ${screen.height}px)` +
    ` and (-webkit-device-pixel-ratio: ${screen.ratio}) and (orientation: portrait)`,
}));
