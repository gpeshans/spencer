import { type NextRequest, NextResponse } from 'next/server';

import { opensOnMonth } from '@/lib/start-page';
import { updateSession } from '@/lib/supabase/proxy-session';

// Next.js 16 renamed Middleware to Proxy. This runs on the Node runtime and is
// used only to pick the start page, keep the Supabase session cookie fresh and
// soft-redirect. Real authorization happens in the (app) layout and Server Actions.
export async function proxy(request: NextRequest) {
  // Before the session: the month's own request checks it.
  if (request.nextUrl.pathname === '/' && opensOnMonth(request)) {
    const month = request.nextUrl.clone();
    month.pathname = '/overview';
    return NextResponse.redirect(month);
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except Next internals, static assets, the manifest and icons.
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icon|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
