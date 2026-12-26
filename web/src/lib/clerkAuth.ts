// What clerkMiddleware decided about a request, from the headers it sets, and what to make of it.
// Pure functions: used by proxy.ts (logs) and the sign-in page (the error card).

/** clerkMiddleware's verdict: on the response (x-clerk-auth-*), and forwarded to the page as request headers. */
export interface AuthVerdict { status: string; reason: string; message: string }

export function verdictOf(headers: Headers): AuthVerdict {
  const get = (name: string) => headers.get(`x-clerk-auth-${name}`) ?? headers.get(`x-middleware-request-x-clerk-auth-${name}`) ?? '';
  return { status: get('status'), reason: get('reason'), message: get('message') };
}

/** Clerk's session cookie: `__session`, or `__session_<suffix>`. Only its presence is looked at. */
export const hasSessionCookie = (names: Iterable<string>) => [...names].some(n => n === '__session' || n.startsWith('__session_'));

// Clerk recovers from these by itself (a refresh, a handshake, or simply signing in).
const RECOVERABLE_TOKEN_REASONS = ['token-expired', 'token-not-active-yet', 'token-iat-in-the-future'];

/**
 * The server couldn't verify a session token at all (Clerk's keys, its API, or the token itself), as opposed to a
 * token that is missing or expired. Then sign-in can't help: <SignIn /> sees the browser signed in and sends it back
 * to `/`, which sees it signed out and sends it to sign-in, again and again.
 */
export function isVerificationFailure(reason: string): boolean {
  if (reason === 'unexpected-error' || reason === 'secret-key-invalid' || reason === 'session-token-kid-mismatch') return true;
  if (reason.startsWith('jwk-')) return true;
  return reason.startsWith('token-') && !RECOVERABLE_TOKEN_REASONS.includes(reason);
}

/** Signed out by the server although the browser holds a session it couldn't verify. */
export const signInCantWork = (verdict: AuthVerdict, cookieNames: Iterable<string>) =>
  verdict.status === 'signed-out' && hasSessionCookie(cookieNames) && isVerificationFailure(verdict.reason);

/**
 * Signed out by the server because the browser's session token had expired and the server couldn't refresh it
 * ("session-token-expired-refresh-refresh_token_not_found"), although the browser holds a session. Clerk in the browser
 * still has it, so <SignIn /> shows nothing and sends it back, and round again: a blank page (#98). The browser
 * refreshes the token instead (RefreshSession).
 */
export const needsTokenRefresh = (verdict: AuthVerdict, cookieNames: Iterable<string>) =>
  verdict.status === 'signed-out' && hasSessionCookie(cookieNames) && !isVerificationFailure(verdict.reason)
  && (verdict.reason.startsWith('session-token-expired') || verdict.reason === 'token-expired');

/** The secret key's shape, for logs: never the key. A stray space, newline or quote breaks Clerk's request header. */
export function keyShape(key: string | undefined): string {
  if (!key) return 'missing';
  const kind = /^sk_live_/.test(key.trim()) ? 'sk_live' : /^sk_test_/.test(key.trim()) ? 'sk_test' : 'other';
  const flags = [/^\s|\s$/.test(key) && 'surrounding-whitespace', /\s/.test(key.trim()) && 'inner-whitespace', /["']/.test(key) && 'quotes']
    .filter(Boolean);
  return `${kind}, ${key.length} characters${flags.length ? `, ${flags.join(', ')}` : ''}`;
}

/** An error's text with the key, and anything that looks like a key or a Bearer value, removed. */
export function redacted(text: string, key: string | undefined): string {
  let out = text;
  for (const k of [key, key?.trim()]) if (k) out = out.split(k).join('[key]');
  return out.replace(/Bearer\s+\S+/g, 'Bearer [key]').replace(/sk_(live|test)_\w+/g, '[key]').slice(0, 300);
}
