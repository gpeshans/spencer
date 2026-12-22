/**
 * Where to go after Google, for someone who opened an invite link. It waits in
 * a cookie because Supabase only returns to the exact callback address on its
 * redirect list, so the address can't carry it.
 */
export const AFTER_SIGN_IN_COOKIE = 'spencer-after-sign-in';

export const invitePath = (token: string) => `/invite/${token}`;

/** An invite page, and nothing else: the value comes from the browser. */
export const isInvitePath = (path: string | undefined): path is string => /^\/invite\/[0-9a-f]{64}$/.test(path ?? '');

/** Browser only. Without a path, forgets an earlier one. */
export function rememberAfterSignIn(path?: string) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${AFTER_SIGN_IN_COOKIE}=${path ?? ''}; Path=/; Max-Age=${path ? 900 : 0}; SameSite=Lax${secure}`;
}
