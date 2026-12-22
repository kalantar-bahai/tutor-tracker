import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { hasSessionCookie, keyShape, redacted, verdictOf } from './lib/clerkAuth';
import { madeUpData } from './lib/madeUpSwitch';

// Clerk on every page and API route. Next 16 calls this file proxy.ts (formerly middleware.ts).
// Only local development on made-up data runs without it (lib/madeUpSwitch.ts).

/** Clerk's part of a request slower than this is logged: it may call Clerk's servers. */
const SLOW_MS = 2_000;
/** At most one probe of Clerk's API per this long, per server instance. */
const PROBE_EVERY_MS = 5 * 60_000;
let lastProbe = -Infinity;

const clerk = clerkMiddleware();

/**
 * clerkMiddleware swallows the error behind "unexpected-error". Fetching Clerk's keys the same way it does shows the
 * error itself: its name, code and redacted text, and the secret key's shape, never the key.
 */
async function probeClerkKeys() {
  const key = process.env.CLERK_SECRET_KEY;
  const url = new URL('/v1/jwks', process.env.CLERK_API_URL || 'https://api.clerk.com');
  try {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(5_000), cache: 'no-store' });
    const body = await res.text();
    let json = 'JSON';
    try { JSON.parse(body); } catch { json = 'not JSON'; }
    console.warn(`Clerk keys probe: ${url.host} answered ${res.status}, ${json}; secret key ${keyShape(key)}`);
  } catch (error) {
    const e = error as Error & { cause?: { code?: string; message?: string } };
    console.warn(`Clerk keys probe: ${url.host} failed: ${e.name}: ${redacted(e.message, key)}`
      + `${e.cause ? ` (cause ${e.cause.code ?? ''} ${redacted(e.cause.message ?? '', key)})` : ''}; secret key ${keyShape(key)}`);
  }
}

/** clerkMiddleware, timed, with a log when it signs out a request that carries a session. Never cookies or tokens. */
async function timedClerk(request: NextRequest, event: NextFetchEvent) {
  const started = performance.now();
  const response = await clerk(request, event);
  const ms = Math.round(performance.now() - started);
  const path = request.nextUrl.pathname;
  const verdict = response ? verdictOf(response.headers) : null;
  if (verdict?.status === 'signed-out' && hasSessionCookie(request.cookies.getAll().map(c => c.name))) {
    console.warn(`clerkMiddleware signed out a request with a session cookie: ${path} reason=${verdict.reason || '-'}`
      + ` message=${redacted(verdict.message, process.env.CLERK_SECRET_KEY).slice(0, 200) || '-'} ${ms} ms`);
    if (verdict.reason === 'unexpected-error' && performance.now() - lastProbe > PROBE_EVERY_MS) {
      lastProbe = performance.now();
      event.waitUntil(probeClerkKeys());
    }
  } else if (ms >= SLOW_MS) {
    console.warn(`clerkMiddleware slow: ${path} ${ms} ms`);
  }
  return response;
}

export default madeUpData() ? () => NextResponse.next() : timedClerk;

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
