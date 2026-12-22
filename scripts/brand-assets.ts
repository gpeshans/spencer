/**
 * Draws the app icons and the iPhone splash screens from `lib/brand.ts`.
 * The files it writes are committed: run it again only when the logo or the
 * list of screens in `lib/splash.ts` changes.
 *
 *   npm run brand:assets
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

import { BRAND_COLORS, COINS, TILE, centred } from '../lib/brand';
import { WORDMARK } from '../lib/brand-wordmark';
import { SPLASH_SCREENS, splashFile } from '../lib/splash';

const root = path.join(import.meta.dirname, '..');

const family = COINS.map(
  ({ x, y, r, fill, eyes }) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>` +
    `<g class="eyes" fill="${BRAND_COLORS.forest}">` +
    `<circle cx="${eyes.x - eyes.dx}" cy="${eyes.y}" r="${eyes.r}"/>` +
    `<circle cx="${eyes.x + eyes.dx}" cy="${eyes.y}" r="${eyes.r}"/></g>`,
).join('');

function tile({ scale, radius, style = '' }: { scale: number; radius: number; style?: string }): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100">${style}` +
    `<rect width="100" height="100" rx="${radius}" fill="${BRAND_COLORS.forest}"/>` +
    `<g transform="${centred(scale)}">${family}</g></svg>\n`
  );
}

/** The name near the top, and the family looking up from the bottom left. */
function splash(width: number, height: number): string {
  const name = (width * 0.64) / WORDMARK.width;
  const coins = width / 80;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<rect width="${width}" height="${height}" fill="${BRAND_COLORS.forest}"/>` +
    `<path fill="#fff" transform="translate(${width * 0.18} ${height * 0.24}) scale(${name})" d="${WORDMARK.path}"/>` +
    `<g transform="translate(${width * -0.2} ${height - coins * 99}) scale(${coins})">${family}</g></svg>`
  );
}

/** Flat colours, so a palette keeps the files small without visible loss. */
async function png(svg: string, size: { width: number; height: number }, file: string): Promise<void> {
  const data = await sharp(Buffer.from(svg), { density: 288 })
    .resize(size)
    .png({ palette: true, colours: 128, effort: 10 })
    .toBuffer();
  await writeFile(path.join(root, file), data);
}

const square = (side: number) => ({ width: side, height: side });

async function main(): Promise<void> {
  // In a browser tab the eyes are smaller than a pixel, so they are left out.
  const style = '<style>@media (max-width: 24px) { .eyes { display: none } }</style>';
  await writeFile(path.join(root, 'app/icon.svg'), tile({ ...TILE, scale: 0.96, style }));

  await png(tile(TILE), square(192), 'public/icon-192.png');
  await png(tile(TILE), square(512), 'public/icon-512.png');
  // Phones cut these two to their own shape: no corners, and room to crop.
  await png(tile({ scale: 0.7, radius: 0 }), square(512), 'public/icon-maskable.png');
  await png(tile({ scale: 0.82, radius: 0 }), square(180), 'app/apple-icon.png');

  await rm(path.join(root, 'public/splash'), { recursive: true, force: true });
  await mkdir(path.join(root, 'public/splash'), { recursive: true });
  for (const screen of SPLASH_SCREENS) {
    const size = { width: screen.width * screen.ratio, height: screen.height * screen.ratio };
    await png(splash(size.width, size.height), size, `public${splashFile(screen)}`);
  }
}

void main();
