import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { madeUpData } from './lib/madeUpSwitch';

// Clerk on every page and API route. Next 16 calls this file proxy.ts (formerly middleware.ts).
// Only local development on made-up data runs without it (lib/madeUpSwitch.ts).

/** Clerk's part of a request slower than this is logged: it may call Clerk's servers. */
const SLOW_MS = 2_000;

const clerk = clerkMiddleware();

/** clerkMiddleware, timed: the log names the path and the time, never cookies or tokens. */
async function timedClerk(request: NextRequest, event: NextFetchEvent) {
  const started = performance.now();
  try {
    return await clerk(request, event);
  } finally {
    const ms = Math.round(performance.now() - started);
    if (ms >= SLOW_MS) console.warn(`clerkMiddleware slow: ${request.nextUrl.pathname} ${ms} ms`);
  }
}

export default madeUpData() ? () => NextResponse.next() : timedClerk;

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
