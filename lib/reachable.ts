/**
 * Whether Spencer's server can be reached right now. Ask before
 * `router.refresh()`: when that fails, Next loads the page anew, and without a
 * connection this ends on the browser's own error page, with everything typed gone.
 */
export async function isReachable(): Promise<boolean> {
  try {
    // A small static file, so that asking costs nothing.
    await fetch('/manifest.webmanifest', { method: 'HEAD', cache: 'no-store' });
    return true;
  } catch {
    return false;
  }
}
