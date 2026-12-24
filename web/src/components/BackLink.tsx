'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

// Each history entry keeps, in history.state, the path of the page shown before it: where going back from it leads.
// It is set when the entry is first shown and kept when coming back to it, so ‹ knows however the viewer got there.
const FROM = 'tutorTrackerFrom';

let current: { path: string; from: string | null } | null = null;

/** The path of the page before this history entry; null when it is the first in the app, undefined when unknown. */
const fromOf = (state: unknown): string | null | undefined => {
  const value = (state as Record<string, unknown> | null)?.[FROM];
  return typeof value === 'string' || value === null ? value : undefined;
};

/** In the root layout: notes, for each history entry, which page was shown before it. */
export function NavTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    // After commit: Next.js has already pushed or replaced the entry.
    let from = fromOf(window.history.state);
    if (from === undefined) {
      // A new entry, or one Next.js replaced (a new ?book= on the same page): the same page keeps what was before it.
      from = current === null ? null : current.path === pathname ? current.from : current.path;
      window.history.replaceState({ ...(window.history.state ?? {}), [FROM]: from }, '');
    }
    current = { path: pathname, from };
  }, [pathname, search]);
  return null;
}

/** Whether going back in history reaches `href` (or one of `alsoBackTo`): the page before this entry is it. */
export function backReaches(href: string, alsoBackTo: string[] = []): boolean {
  const from = fromOf(window.history.state);
  if (!from) return false;
  return from === new URL(href, location.href).pathname || alsoBackTo.some(prefix => from.startsWith(prefix));
}

/**
 * The ‹ arrow. When the page before this one is where it leads (or one of `alsoBackTo`, path prefixes), it goes back
 * in history, as the phone's back gesture would, so that page comes back as the viewer left it. Otherwise (opened from
 * a link, or after a save), it opens `href`.
 */
export default function BackLink({ href, label, alsoBackTo = [] }: { href: string; label: string; alsoBackTo?: string[] }) {
  const router = useRouter();
  return (
    <Link href={href} aria-label={label} className="flex h-11 w-11 shrink-0 items-center text-[22px]"
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        if (backReaches(href, alsoBackTo)) {
          event.preventDefault();
          router.back();
        }
      }}>
      ‹
    </Link>
  );
}
