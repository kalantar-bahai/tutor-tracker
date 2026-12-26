'use client';

import { SignIn, useAuth } from '@clerk/nextjs';
import { useEffect, useState, type ReactNode } from 'react';

/** One refresh per this long: a second one so soon means it didn't help, so the error card shows, not a loop. */
const AGAIN_MS = 60_000;
const TRIED = 'tt-session-refresh';

/**
 * The server signed the browser out because its session token had expired and it couldn't refresh it (#98). Clerk in
 * the browser still has the session: a fresh token from it sets the session cookie again, and the page is asked for
 * again. With no session here, Clerk's sign-in; if a refresh didn't help, the error card (failed).
 */
export default function RefreshSession({ working, failed }: { working: string; failed: ReactNode }) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    const last = Number(sessionStorage.getItem(TRIED) ?? 0);
    const again = Date.now() - last < AGAIN_MS;
    if (!again) sessionStorage.setItem(TRIED, String(Date.now()));
    // Asked again so soon: it didn't help, so the card (after this render, as a refresh that fails).
    (again ? Promise.reject(new Error('again')) : getToken({ skipCache: true }))
      .then(() => window.location.replace(backTo()), () => setStuck(true));
  }, [isLoaded, isSignedIn, getToken]);
  if (isLoaded && !isSignedIn) return <SignIn />;
  if (stuck) return <>{failed}</>;
  return <p role="status" className="text-sm text-slate-500">{working}</p>;
}

/** Where to go back to: the sign-in's own redirect_url when it is a path on this site, else the home page. */
function backTo(): string {
  const to = new URLSearchParams(window.location.search).get('redirect_url');
  if (!to) return '/';
  try {
    const url = new URL(to, window.location.origin);
    return url.origin === window.location.origin && !url.pathname.startsWith('/sign-in') ? url.pathname + url.search : '/';
  } catch { return '/'; }
}
