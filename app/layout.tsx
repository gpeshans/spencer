import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Geist, Geist_Mono } from 'next/font/google';
import { headers } from 'next/headers';

import { Splash } from '@/components/splash';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { STARTUP_IMAGES } from '@/lib/splash';
import './globals.css';

// Variable names must match the tokens referenced in globals.css @theme.
const geistSans = Geist({ variable: '--font-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
// Display face for the "Spencer" wordmark and the headlines of the login screen: `font-display`.
const brandFont = Bricolage_Grotesque({ variable: '--font-brand', subsets: ['latin'] });

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? '';

export const metadata: Metadata = {
  // Link previews need whole addresses. Without this, Next takes Vercel's own.
  metadataBase: URL.canParse(SITE_URL) ? new URL(SITE_URL) : undefined,
  title: { default: 'Spencer', template: '%s · Spencer' },
  description: 'One budget for the whole family. Add what you spend in seconds, see what’s left, and ask for reports with charts.',
  openGraph: { siteName: 'Spencer', type: 'website' },
  applicationName: 'Spencer',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Spencer',
    startupImage: STARTUP_IMAGES,
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // The Proxy sets a per-request CSP nonce on the request headers. The inline
  // scripts of the splash and next-themes are only allowed to run with it.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${brandFont.variable} h-full antialiased`}
    >
      <body className="min-h-dvh bg-background text-foreground">
        <Splash nonce={nonce} />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          {children}
          <Toaster position="top-center" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
