'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { rememberAfterSignIn } from '@/lib/after-sign-in';
import { createClient } from '@/lib/supabase/client';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

/**
 * `next` is an invite page to come back to. `isChoosingAccount` has Google ask
 * which account to use: with only one signed in, it would take that one again.
 */
export function GoogleSignInButton({ next, isChoosingAccount = false }: { next?: string; isChoosingAccount?: boolean }) {
  const [loading, setLoading] = useState(false);

  async function signIn() {
    setLoading(true);
    rememberAfterSignIn(next);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: isChoosingAccount ? { prompt: 'select_account' } : undefined,
      },
    });
    if (error) {
      setLoading(false);
      toast.error('Could not start sign-in. Please try again.');
    }
    // On success the browser is redirected to Google, so no reset needed.
  }

  return (
    <Button
      onClick={signIn}
      disabled={loading}
      size="lg"
      className="h-14 w-full gap-3 bg-white text-base text-[#1F1F1F] hover:bg-white/90"
    >
      <GoogleIcon />
      {loading ? 'Redirecting…' : 'Continue with Google'}
    </Button>
  );
}
