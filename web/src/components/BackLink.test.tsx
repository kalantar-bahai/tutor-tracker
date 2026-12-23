// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

const { router, path } = vi.hoisted(() => ({ router: { back: vi.fn(), push: vi.fn(), prefetch: vi.fn() }, path: { current: '/' } }));
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => path.current }));

import BackLink, { NavTracker } from './BackLink';

afterEach(() => {
  cleanup();
  router.back.mockReset();
});

const visit = (pathname: string, rerender?: (ui: React.ReactNode) => void) => {
  path.current = pathname;
  if (rerender) rerender(<NavTracker />);
  else return render(<NavTracker />);
};

test('when the page before is where ‹ leads, it goes back in history', () => {
  const { rerender } = visit('/')!;
  visit('/circles/c', rerender);
  render(<BackLink href="/?tab=accompanying" label="Back" />);
  fireEvent.click(screen.getByRole('link', { name: 'Back' }));
  expect(router.back).toHaveBeenCalledTimes(1);
});

test('otherwise it is a plain link to its page', () => {
  const { rerender } = visit('/circles/c/gatherings/new')!;
  visit('/circles/c', rerender);
  render(<BackLink href="/" label="Back" />);
  const link = screen.getByRole('link', { name: 'Back' });
  expect(link.getAttribute('href')).toBe('/');
  fireEvent.click(link);
  expect(router.back).not.toHaveBeenCalled();
});
