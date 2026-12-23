/**
 * The coin family: the geometry and colours of Spencer's logo, in a 100×100
 * box. The app's `Logo` draws it, and `scripts/brand-assets.ts` makes the icons,
 * splash screens and link preview from it. Run `npm run brand:assets` after a
 * change here.
 */
export const BRAND_COLORS = {
  forest: '#07382B',
  /** What the house on the login screen stands on. */
  ground: '#0C4B3A',
  sun: '#FFB81F',
  mint: '#7CF2C0',
  coral: '#FF6B4A',
} as const;

/** A coin has two eyes, `eyes.dx` either side of `eyes.x`. */
export type CoinShape = {
  x: number;
  y: number;
  r: number;
  fill: string;
  eyes: { x: number; y: number; r: number; dx: number };
};

/** Back to front. */
export const COINS: readonly CoinShape[] = [
  { x: 35, y: 42, r: 29, fill: BRAND_COLORS.sun, eyes: { x: 38, y: 36, r: 3.6, dx: 7.6 } },
  { x: 71, y: 55, r: 22, fill: BRAND_COLORS.mint, eyes: { x: 74, y: 49, r: 3, dx: 6.3 } },
  { x: 48, y: 76, r: 15, fill: BRAND_COLORS.coral, eyes: { x: 49.5, y: 74, r: 2.4, dx: 5 } },
];

/** How much of the icon tile the family fills, and the tile's corner radius. */
export const TILE = { scale: 0.86, radius: 23 } as const;

/** The transform that centres the drawing in the 100×100 tile at `scale`. */
export function centred(scale: number): string {
  // The family's own middle: x 6–93, y 13–91.
  const [cx, cy] = [49.5, 52];
  return `translate(${round(50 - cx * scale)} ${round(50 - cy * scale)}) scale(${scale})`;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
