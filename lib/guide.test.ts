import { describe, expect, it } from 'vitest';

import { boxAround, isInside } from './guide';

describe('boxAround', () => {
  it('covers every link of a step, with room to spare', () => {
    const month = { x: 130, y: 780, width: 130, height: 64 };
    const year = { x: 260, y: 780, width: 130, height: 64 };
    expect(boxAround([month, year], 5)).toEqual({ x: 125, y: 775, width: 270, height: 74 });
    expect(boxAround([year, month], 0)).toEqual({ x: 130, y: 780, width: 260, height: 64 });
  });

  it('is nothing around nothing', () => {
    expect(boxAround([], 5)).toBeNull();
  });
});

describe('isInside', () => {
  const box = { x: 10, y: 20, width: 100, height: 40 };

  it.each([
    [{ x: 60, y: 40 }, true],
    [{ x: 10, y: 60 }, true],
    [{ x: 9, y: 40 }, false],
    [{ x: 111, y: 40 }, false],
    [{ x: 60, y: 19 }, false],
    [{ x: 60, y: 61 }, false],
  ])('%o: %s', (point, expected) => {
    expect(isInside(box, point)).toBe(expected);
  });
});
