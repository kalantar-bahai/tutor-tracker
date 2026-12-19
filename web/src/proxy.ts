import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { madeUpData } from './lib/madeUpSwitch';

// Clerk on every page and API route. Next 16 calls this file proxy.ts (formerly middleware.ts).
// Only local development on made-up data runs without it (lib/madeUpSwitch.ts).
export default madeUpData() ? () => NextResponse.next() : clerkMiddleware();

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
