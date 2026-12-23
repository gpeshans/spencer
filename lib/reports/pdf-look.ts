import type { PdfOptions } from 'report-engine/pdf';

import { BRAND_COLORS, COINS } from '@/lib/brand';

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

/** A report's PDF as Spencer's own: the coins beside the name, and the colours of the light theme (app/globals.css). */
export const PDF_LOOK = {
  brand: 'Spencer',
  logo: {
    // Just around the coins: on paper they go without their tile.
    viewBox: '4 11 91 82',
    width: 19,
    height: 19,
    paths: COINS.flatMap(({ x, y, r, fill, eyes }) => [
      { d: circle(x, y, r), fill },
      { d: circle(eyes.x - eyes.dx, eyes.y, eyes.r) + circle(eyes.x + eyes.dx, eyes.y, eyes.r), fill: BRAND_COLORS.forest },
    ]),
  },
  colors: {
    ink: '#0b251d',
    muted: '#536960',
    soft: '#edf7f2',
    line: '#d8e6df',
    axis: '#8fa89c',
    brand: '#0c4b3a',
  },
} satisfies Pick<PdfOptions, 'brand' | 'logo' | 'colors'>;
