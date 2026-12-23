// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// Next.js's router stands in as the browser's history: a push adds an entry, back returns to the one before.
const { router, at } = vi.hoisted(() => ({
  router: { back: vi.fn(), push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() },
  at: { path: '/', search: '' },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => at.path,
  useSearchParams: () => new URLSearchParams(at.search),
}));

import BackLink, { NavTracker } from './BackLink';

let rerender: (ui: React.ReactNode) => void;
const show = () => rerender(<NavTracker />);

/** Shows `url` as a new history entry (a link followed), or in place of the current one. */
function open(url: string, how: 'push' | 'replace' = 'push') {
  if (how === 'push') window.history.pushState(null, '', url);
  else window.history.replaceState(null, '', url);
  const { pathname, search } = new URL(url, location.href);
  Object.assign(at, { path: pathname, search });
  show();
}

/** Back one entry, as the browser does, and shows the page there. */
async function back() {
  await new Promise<void>(resolve => {
    window.addEventListener('popstate', () => resolve(), { once: true });
    window.history.back();
  });
  Object.assign(at, { path: location.pathname, search: location.search });
  show();
}

/** Taps ‹ on the current page; resolves once any history back it asked for has happened. */
async function tapBack(href: string, alsoBackTo?: string[]) {
  const arrow = render(<BackLink href={href} label="Back" alsoBackTo={alsoBackTo} />);
  const calls = router.back.mock.calls.length;
  fireEvent.click(screen.getByRole('link', { name: 'Back' }));
  arrow.unmount();
  const wentBack = router.back.mock.calls.length > calls;
  if (wentBack) await act(back);
  return wentBack;
}

beforeEach(() => {
  router.back.mockReset();
  window.history.replaceState(null, '', '/?tab=accompanying');
  Object.assign(at, { path: '/', search: 'tab=accompanying' });
  ({ rerender } = render(<NavTracker />));
});
afterEach(cleanup);

test('when the page before is where ‹ leads, it goes back in history', async () => {
  open('/circles/c?from=accompanying');
  expect(await tapBack('/?tab=accompanying')).toBe(true);
  expect(location.search).toBe('?tab=accompanying');
});

test('two steps back: circle → person → ‹ → ‹ returns to the tab by history both times', async () => {
  open('/circles/c?from=accompanying');
  open('/people/p');
  expect(await tapBack('/', ['/circles/'])).toBe(true);
  expect(location.pathname).toBe('/circles/c');
  expect(await tapBack('/?tab=accompanying')).toBe(true);
  expect(location.pathname).toBe('/');
});

test('the back gesture, then ‹, still goes back in history', async () => {
  open('/circles/c?from=accompanying');
  open('/people/p');
  await act(back);
  expect(await tapBack('/?tab=accompanying')).toBe(true);
});

test('a page that replaced its entry (a new ?book=) keeps what was before it', async () => {
  open('/circles/c?from=accompanying');
  open('/people/p');
  open('/people/p?book=1', 'replace');
  expect(await tapBack('/', ['/circles/'])).toBe(true);
  expect(location.pathname).toBe('/circles/c');
});

test('otherwise it is a plain link to its page', async () => {
  open('/circles/c');
  open('/circles/c/gatherings/new');
  open('/circles/c?saved=1');
  const arrow = render(<BackLink href="/" label="Back" />);
  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/');
  arrow.unmount();
  expect(await tapBack('/')).toBe(false);
});

test('the first page in the app: a plain link', async () => {
  window.history.replaceState(null, '', '/circles/c');
  expect(await tapBack('/')).toBe(false);
});
