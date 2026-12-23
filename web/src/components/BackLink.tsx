'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

// The pathname shown before the current one, in this tab's visit to the app.
let previousPath: string | null = null;
let currentPath: string | null = null;

/** In the root layout: notes each page shown, so that ‹ can tell whether the page before is the one it leads to. */
export function NavTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname === currentPath) return;
    previousPath = currentPath;
    currentPath = pathname;
  }, [pathname]);
  return null;
}

/**
 * The ‹ arrow. When the page before this one is where it leads, it goes back in history, as the phone's back gesture
 * would, so that page comes back as the viewer left it. Otherwise (opened from a link, or after a save), it opens `href`.
 */
export default function BackLink({ href, label }: { href: string; label: string }) {
  const router = useRouter();
  return (
    <Link href={href} aria-label={label} className="flex h-11 w-11 shrink-0 items-center text-[22px]"
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        if (previousPath !== null && previousPath === new URL(href, location.href).pathname) {
          event.preventDefault();
          previousPath = null;
          router.back();
        }
      }}>
      ‹
    </Link>
  );
}
