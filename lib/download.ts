/**
 * Downloads one of the app's own files, under the name the server gives it. It
 * fetches the file first, rather than linking to it, so that the page can show
 * that it's working, and a failure is a message there and not an error page.
 */
export async function download(address: string): Promise<{ error: string | null }> {
  try {
    const response = await fetch(address, { cache: 'no-store' });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      return { error: body?.error?.message ?? 'The file couldn’t be made. Try again in a moment.' };
    }
    const name = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1];
    save(await response.blob(), name ?? 'spencer');
    return { error: null };
  } catch {
    return { error: 'That didn’t go through. Check your connection and try again.' };
  }
}

function save(file: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers start the download only after this turn; give them a moment.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
