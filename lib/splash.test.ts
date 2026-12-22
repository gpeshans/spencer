import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { BRAND_COLORS } from './brand';
import { SPLASH_SCREENS, splashFile } from './splash';

describe('splash screens', () => {
  // iOS ignores an image that doesn't match the screen exactly.
  it.each(SPLASH_SCREENS)('has an image for $width×$height at $ratio×', async (screen) => {
    const image = sharp(path.join(process.cwd(), 'public', splashFile(screen)));
    const { width, height } = await image.metadata();
    expect({ width, height }).toEqual({
      width: screen.width * screen.ratio,
      height: screen.height * screen.ratio,
    });

    const { data } = await image.removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const corner = `#${data.subarray(0, 3).toString('hex')}`;
    expect(corner.toUpperCase()).toBe(BRAND_COLORS.forest);
  });
});
