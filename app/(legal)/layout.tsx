import Link from 'next/link';

import { Logo } from '@/components/logo';
import { SiteFooter } from '@/components/site-footer';
import { Wordmark } from '@/components/wordmark';

/** Pages to read, for anyone: signed in or not (`isPublicPath` in the proxy). */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-sidebar pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
        <div className="mx-auto flex h-14 max-w-2xl items-center px-5">
          <Link
            href="/"
            aria-label="Spencer home"
            className="-ml-1 flex items-center gap-2 rounded-md px-1 py-1.5 outline-none transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-sidebar-ring"
          >
            <Logo className="size-7" />
            <Wordmark className="text-white" />
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-8 pb-12 tablet:pt-12">{children}</main>
      <div className="border-t pb-[env(safe-area-inset-bottom)]">
        <SiteFooter withTerms className="mx-auto max-w-2xl px-5 py-3" />
      </div>
    </div>
  );
}
