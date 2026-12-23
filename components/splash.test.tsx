import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { showSplash } from './splash';

/** What the browser's window has and Node doesn't, as far as the splash needs it. */
function openWindow({ isInstalled = true, isApple = false, isStorageBlocked = false } = {}) {
  const stored = new Map<string, string>();
  const colors: string[] = [];
  const dataset: { splash?: string } = {};
  let onLoad = () => {};
  vi.stubGlobal('matchMedia', () => ({ matches: isInstalled }));
  vi.stubGlobal('navigator', isApple ? { standalone: true } : {});
  vi.stubGlobal('requestAnimationFrame', (paint: () => void) => setTimeout(paint, 16));
  vi.stubGlobal('addEventListener', (_: 'load', listener: () => void) => (onLoad = listener));
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => {
      if (isStorageBlocked) throw new Error('SecurityError');
      return stored.get(key) ?? null;
    },
    setItem: (key: string, value: string) => stored.set(key, value),
  });
  vi.stubGlobal('document', {
    documentElement: { dataset },
    createElement: () => ({ content: '', remove: () => colors.shift() }),
    head: { prepend: (meta: { content: string }) => colors.unshift(meta.content) },
  });
  return {
    colors,
    start: () => showSplash({ installed: '', least: 600, most: 5000, color: 'forest' }),
    load: () => onLoad(),
    splash: () => dataset.splash,
    after: (ms: number) => vi.advanceTimersByTimeAsync(ms),
  };
}

describe('the splash of the installed app', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('covers the page until it is ready, and colours the bar above it', async () => {
    const app = openWindow();
    app.start();
    await app.after(3000);
    expect(app.splash()).toBe('shown');
    expect(app.colors).toEqual(['forest']);

    app.load();
    await app.after(0);
    expect(app.splash()).toBe('leaving');
    expect(app.colors).toEqual([]);
    await app.after(700);
    expect(app.splash()).toBeUndefined();
  });

  it('stays long enough to be seen when the page is ready at once', async () => {
    const app = openWindow();
    app.start();
    app.load();
    await app.after(600);
    expect(app.splash()).toBe('shown');
    await app.after(16);
    expect(app.splash()).toBe('leaving');
  });

  it("doesn't hold up an iPhone, which has shown the picture already", async () => {
    const app = openWindow({ isApple: true });
    app.start();
    app.load();
    await app.after(50);
    expect(app.splash()).toBe('leaving');
  });

  it('goes by itself when the page never finishes loading', async () => {
    const app = openWindow();
    app.start();
    await app.after(5000);
    expect(app.splash()).toBe('leaving');
    await app.after(700);
    app.load();
    await app.after(5000);
    expect(app.splash()).toBeUndefined();
  });

  it('shows once per window', async () => {
    const app = openWindow();
    app.start();
    app.load();
    await app.after(2000);
    app.start();
    expect(app.splash()).toBeUndefined();
  });

  it.each([
    ['a browser tab', { isInstalled: false }],
    ['a window that can’t remember it', { isStorageBlocked: true }],
  ])('stays away from %s', (_, kind) => {
    const app = openWindow(kind);
    app.start();
    expect(app.splash()).toBeUndefined();
    expect(app.colors).toEqual([]);
  });
});
