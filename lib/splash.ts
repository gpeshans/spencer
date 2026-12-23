interface Screen {
  width: number;
  height: number;
  /** Device pixels per CSS pixel. */
  ratio: number;
}

/** In CSS pixels, held upright. */
const IPHONES: Screen[] = [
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
];

const IPADS: Screen[] = [
  { width: 744, height: 1133, ratio: 2 }, // mini 6 and 7
  { width: 768, height: 1024, ratio: 2 }, // 6, mini 5
  { width: 810, height: 1080, ratio: 2 }, // 7 to 9
  { width: 820, height: 1180, ratio: 2 }, // 10 and 11, Air 4 and 5, Air 11"
  { width: 834, height: 1112, ratio: 2 }, // Air 3
  { width: 834, height: 1194, ratio: 2 }, // Pro 11", up to the M2
  { width: 834, height: 1210, ratio: 2 }, // Pro 11", from the M4
  { width: 1024, height: 1366, ratio: 2 }, // Pro 12.9", Air 13"
  { width: 1032, height: 1376, ratio: 2 }, // Pro 13"
];

export interface SplashScreen extends Screen {
  orientation: 'portrait' | 'landscape';
}

/**
 * Screens that get their own splash image. iOS shows one only when it matches
 * the screen exactly; anything else, such as an iPhone on its side, starts on a
 * plain background. Android shows the icon on the manifest's background colour
 * instead. Once the page is there, `Splash` takes over on every system.
 */
export const SPLASH_SCREENS: SplashScreen[] = [
  ...IPHONES.map((screen) => ({ ...screen, orientation: 'portrait' as const })),
  ...IPADS.flatMap((screen) => [
    { ...screen, orientation: 'portrait' as const },
    { ...screen, orientation: 'landscape' as const },
  ]),
];

/** The image's own size, in device pixels. */
export function splashSize({ width, height, ratio, orientation }: SplashScreen): { width: number; height: number } {
  const upright = { width: width * ratio, height: height * ratio };
  return orientation === 'portrait' ? upright : { width: upright.height, height: upright.width };
}

export function splashFile(screen: SplashScreen): string {
  const { width, height } = splashSize(screen);
  return `/splash/${width}x${height}.png`;
}

/** For `metadata.appleWebApp.startupImage`. */
export const STARTUP_IMAGES = SPLASH_SCREENS.map((screen) => ({
  url: splashFile(screen),
  media:
    // An iPad on its side still reports the width it has upright.
    `(device-width: ${screen.width}px) and (device-height: ${screen.height}px)` +
    ` and (-webkit-device-pixel-ratio: ${screen.ratio}) and (orientation: ${screen.orientation})`,
}));
