/**
 * Draws the app icons, the iPhone and iPad splash screens and the picture that
 * link previews show, from `lib/brand.ts` and `components/house.svg`. The files
 * it writes are committed: run it again only when one of those or the list of
 * screens in `lib/splash.ts` changes.
 *
 *   npm run brand:assets
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

import { BRAND_COLORS, COINS, TILE, centred } from '../lib/brand';
import { WORDMARK } from '../lib/brand-wordmark';
import { SPLASH_SCREENS, splashFile, splashSize } from '../lib/splash';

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

/** How far the family reaches from the left edge of the screen, in its own units. */
const FAMILY_WIDTH = Math.max(...COINS.map(({ x, r }) => x + r)) - 16;

/** The family looks up from the bottom left, at the name above it or, on a wide screen, beside it. */
function splash(width: number, height: number): string {
  const wide = width > height;
  const coins = wide ? height / 104 : Math.min(width / 80, height / 142);
  const beside = wide ? FAMILY_WIDTH * coins : 0;
  const nameWidth = (width - beside) * (wide ? 0.7 : 0.64);
  const name = { x: beside + (width - beside - nameWidth) / 2, y: height * (wide ? 0.4 : 0.24), scale: nameWidth / WORDMARK.width };
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<rect width="${width}" height="${height}" fill="${BRAND_COLORS.forest}"/>` +
    `<path fill="#fff" transform="translate(${name.x} ${name.y}) scale(${name.scale})" d="${WORDMARK.path}"/>` +
    `<g transform="translate(${coins * -16} ${height - coins * 99}) scale(${coins})">${family}</g></svg>`
  );
}

/** The family's house, 600×540 units, standing on `ground` in the middle of `width`. */
async function houseAt({ width, ground, scale }: { width: number; ground: number; scale: number }): Promise<string> {
  const file = await readFile(path.join(root, 'components/house.svg'), 'utf8');
  const drawing = file.replace(/<style>[^]*<\/style>/, '').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '');
  const size = { width: 600 * scale, height: 540 * scale };
  return `<svg x="${(width - size.width) / 2}" y="${ground - size.height}" width="${size.width}" height="${size.height}" viewBox="0 20 600 540">${drawing}</svg>`;
}

/** What a chat or a social network shows for a link: the login screen's scene. Some crop it to a square. */
async function linkPreview({ width, height }: { width: number; height: number }): Promise<string> {
  const ground = height - 58;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<rect width="${width}" height="${height}" fill="${BRAND_COLORS.forest}"/>` +
    `<rect y="${ground}" width="${width}" height="${height - ground}" fill="${BRAND_COLORS.ground}"/>` +
    `<g transform="translate(44 36) scale(0.84)">${family}</g>` +
    `<path fill="#fff" transform="translate(138 97) scale(${190 / WORDMARK.width})" d="${WORDMARK.path}"/>` +
    `${await houseAt({ width, ground, scale: 0.98 })}</svg>`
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

  const card = { width: 1200, height: 630 };
  await png(await linkPreview(card), card, 'app/opengraph-image.png');

  await rm(path.join(root, 'public/splash'), { recursive: true, force: true });
  await mkdir(path.join(root, 'public/splash'), { recursive: true });
  for (const screen of SPLASH_SCREENS) {
    const size = splashSize(screen);
    await png(splash(size.width, size.height), size, `public${splashFile(screen)}`);
  }
}

void main();
