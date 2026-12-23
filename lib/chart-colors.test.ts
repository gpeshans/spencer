import { describe, expect, it } from 'vitest';

import { BUCKETS } from './categories';
import { MEMBER_COLORS } from './members';
import { REPORT_COLORS } from './reports/presentation';

/** The page in light, and in dark the page and the cards on it (app/globals.css). */
const SURFACES = ['#ffffff', '#081913', '#0e241d'];

type Rgb = [number, number, number];

const linear = (hex: string) =>
  [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as Rgb;

const times = (matrix: Rgb[], [r, g, b]: Rgb) => matrix.map((row) => row[0] * r + row[1] * g + row[2] * b) as Rgb;

/** What a colour looks like to people who don't see red, or green (Machado et al., 2009). */
const SIGHT: Record<string, Rgb[]> = {
  'full sight': [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  'no red': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'no green': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};

/** How far apart two colours look: their distance in OKLab, times 100. */
function difference(a: string, b: string, sight: string): number {
  const [from, to] = [a, b].map((hex) => {
    const seen = times(SIGHT[sight]!, linear(hex)).map((value) => Math.min(1, Math.max(0, value))) as Rgb;
    const cones = times([[0.41222147, 0.53633254, 0.05144599], [0.2119035, 0.68069955, 0.10739696], [0.08830246, 0.28171884, 0.6299787]], seen).map(Math.cbrt) as Rgb;
    return times([[0.21045426, 0.79361779, -0.00407205], [1.9779985, -2.42859221, 0.45059371], [0.02590404, 0.78277177, -0.80867577]], cones);
  }) as [Rgb, Rgb];
  return 100 * Math.hypot(...from.map((value, at) => value - to[at]!));
}

const luminance = (hex: string) => linear(hex).reduce((sum, value, at) => sum + value * [0.2126, 0.7152, 0.0722][at]!, 0);

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

const allPairs = (colors: readonly string[]) => colors.flatMap((a, at) => colors.slice(at + 1).map((b) => [a, b] as const));
const neighbours = (colors: readonly string[]) => colors.slice(1).map((b, at) => [colors[at]!, b] as const);

const bucketColors = BUCKETS.map((bucket) => bucket.color);

describe('the colours of charts', () => {
  it.each([
    ['buckets', allPairs(bucketColors)],
    ['people', allPairs(MEMBER_COLORS)],
    ['the first series of a report', allPairs(REPORT_COLORS.slice(0, 4))],
    ['neighbours in a report', neighbours(REPORT_COLORS)],
  ])('tells %s apart, for colour-blind people too', (_, pairs) => {
    for (const [a, b] of pairs) {
      expect(difference(a, b, 'full sight'), `${a} and ${b}`).toBeGreaterThan(15);
      expect(difference(a, b, 'no red'), `${a} and ${b} without red`).toBeGreaterThan(8);
      expect(difference(a, b, 'no green'), `${a} and ${b} without green`).toBeGreaterThan(8);
    }
  });

  it('keeps people clear of the buckets', () => {
    for (const person of MEMBER_COLORS) {
      for (const bucket of bucketColors) expect(difference(person, bucket, 'full sight'), `${person} and ${bucket}`).toBeGreaterThan(9);
    }
  });

  // Not the buckets: the yellow one is too light on white, so each has its name beside the bar.
  it.each([...MEMBER_COLORS, ...REPORT_COLORS])('shows %s on light and dark', (color) => {
    for (const surface of SURFACES) expect(contrast(color, surface), `on ${surface}`).toBeGreaterThan(3);
  });
});
