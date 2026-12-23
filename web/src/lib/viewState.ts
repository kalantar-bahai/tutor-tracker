'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

// Where the viewer was on a page, so that going back to it (the ‹ arrow or the phone's back gesture) returns them
// there: the scroll position, and whatever a list keeps with useViewState (open rows, search text; later the
// Accompanying filters).
//
// It is kept per history entry, as a browser keeps a page's form fields: each entry gets an id in history.state, and
// the view is saved in sessionStorage under that id. Coming back to an entry (back, forward, reload) finds its id and
// its view; opening the page afresh is a new entry with nothing saved. sessionStorage is this browser tab's only and
// ends with it. Only ids and what the viewer typed are kept, nothing cluster-notebook answered.

const PREFIX = 'tutor-tracker:view:';
const ENTRY = 'tutorTrackerView';

/** The current history entry's id, given to it on first asking. Call after commit, when Next.js has updated history. */
function entryId(): string {
  const state = (window.history.state ?? {}) as Record<string, unknown>;
  if (typeof state[ENTRY] === 'string') return state[ENTRY];
  const id = crypto.randomUUID();
  // Next.js's own state is kept alongside; it passes our key on when it updates this entry.
  window.history.replaceState({ ...state, [ENTRY]: id }, '');
  return id;
}

function read<T>(key: string): T | undefined {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    return raw === null ? undefined : (JSON.parse(raw) as T);
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: coming back then starts afresh, nothing worse.
  }
}

/** Like useState, but coming back to this history entry brings back the value it had. */
export function useViewState<T>(name: string, initial: T): [T, (next: T | ((previous: T) => T)) => void] {
  const [value, setValue] = useState(initial);
  const [key, setKey] = useState<string | null>(null);
  // After commit, so the first render matches the server's, and before paint, so nothing shows the fresh state first.
  useLayoutEffect(() => {
    const entryKey = `${entryId()}:${name}`;
    const saved = read<T>(entryKey);
    /* eslint-disable react-hooks/set-state-in-effect -- the saved value lives outside React, read once on mount */
    if (saved !== undefined) setValue(saved);
    setKey(entryKey);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [name]);
  useEffect(() => {
    if (key) write(key, value);
  }, [key, value]);
  return [value, useCallback((next: T | ((previous: T) => T)) => setValue(next), [])];
}

// Work a restored page is still doing before it is as tall as it was (a reopened row loading its circles).
const holds = new Set<symbol>();
/** How long a restored scroll position waits for held work. */
const HOLD_LIMIT_MS = 3000;

/** Keeps the scroll position from being restored until the returned function is called. */
export function holdScroll(): () => void {
  const hold = Symbol('hold');
  holds.add(hold);
  return () => { holds.delete(hold); };
}

/** For a page: keeps its scroll position in this history entry, and on coming back restores it once held work is done. */
export function useScrollPosition() {
  useLayoutEffect(() => {
    const key = `${entryId()}:scroll`;
    const target = read<number>(key);
    let frame = 0;
    let saving = false;
    const save = () => {
      if (saving) return;
      saving = true;
      requestAnimationFrame(() => { saving = false; write(key, window.scrollY); });
    };
    const listen = () => window.addEventListener('scroll', save, { passive: true });
    const started = performance.now();
    let frames = 0;
    const restore = () => {
      // Two frames at least, so that rows reopened on mount have taken their holds; then waits, but not for ever.
      if (++frames < 2 || (holds.size > 0 && performance.now() - started < HOLD_LIMIT_MS)) {
        frame = requestAnimationFrame(restore);
        return;
      }
      window.scrollTo(0, target ?? 0);
      listen();
    };
    if (target === undefined) listen();
    else frame = requestAnimationFrame(restore);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', save);
    };
  }, []);
}

/** The component form, for server-rendered pages. */
export function KeepScrollPosition() {
  useScrollPosition();
  return null;
}
