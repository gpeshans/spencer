'use client';

import { Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { realBrowserLink, type InAppBrowser } from '@/lib/in-app-browser';

/** Shown where people sign in, inside another app's browser, where Google sign-in fails. */
export function InAppBrowserNotice({ app, platform, path = '/' }: InAppBrowser & { path?: string }) {
  const address = () => `${window.location.origin}${path}`;

  function open() {
    const link = realBrowserLink(address(), platform);
    if (link) window.location.href = link;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(address());
      toast.success('Link copied. Paste it in your browser.');
    } catch {
      // Some in-app browsers block the clipboard.
      toast('Open this address in your browser', { description: address(), duration: 15_000 });
    }
  }

  return (
    <section
      aria-label="Open Spencer in your browser"
      className="flex w-full flex-col gap-3 rounded-2xl border bg-muted/50 p-4 text-sm"
    >
      <div className="space-y-1">
        <p className="font-medium">Google sign-in doesn’t work inside {app ?? 'this app'}</p>
        <p className="text-muted-foreground">
          {platform === 'other'
            ? 'Copy the link and open it in your browser.'
            : 'Open Spencer in your browser to sign in. If the button does nothing, tap the ⋯ or share menu, then “Open in browser”.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {platform !== 'other' && (
          <Button size="lg" className="h-11 grow" onClick={open}>
            <ExternalLink /> Open in browser
          </Button>
        )}
        <Button size="lg" variant="outline" className="h-11 grow" onClick={copy}>
          <Copy /> Copy link
        </Button>
      </div>
    </section>
  );
}
