import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { PDF_LOOK } from './pdf-look';

describe('PDF_LOOK', () => {
  it('has the colours of the light theme', () => {
    const css = readFileSync('app/globals.css', 'utf8');
    const light = css.slice(css.indexOf(':root {'), css.indexOf('.dark {'));
    const token = (name: string) => light.match(new RegExp(`--${name}: ([^;]+);`))?.[1];
    expect(PDF_LOOK.colors).toMatchObject({
      ink: token('foreground'),
      muted: token('muted-foreground'),
      soft: token('muted'),
      line: token('border'),
      brand: token('primary'),
    });
  });
});
