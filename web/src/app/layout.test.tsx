import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, test, vi } from 'vitest';

const { clerk, switches } = vi.hoisted(() => ({
  clerk: { props: null as Record<string, unknown> | null },
  switches: { madeUp: false },
}));
vi.mock('@clerk/nextjs', () => ({
  ClerkProvider: ({ children, ...props }: { children: React.ReactNode }) => {
    clerk.props = props;
    return <>{children}</>;
  },
}));
vi.mock('next-intl', () => ({ NextIntlClientProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en', getTranslations: async () => (key: string) => key }));
vi.mock('@/lib/madeUpSwitch', () => ({ madeUpData: () => switches.madeUp }));
vi.mock('./globals.css', () => ({}));

import RootLayout from './layout';

beforeEach(() => {
  clerk.props = null;
  switches.madeUp = false;
});

test('Clerk gets our sign-in page and "/" after sign-in from code, not from build-time variables', async () => {
  const html = renderToStaticMarkup(await RootLayout({ children: <p>page</p> }));
  expect(clerk.props).toEqual({ signInUrl: '/sign-in', signInFallbackRedirectUrl: '/' });
  expect(html).toContain('<p>page</p>');
});

test('with made-up data there is no ClerkProvider', async () => {
  switches.madeUp = true;
  const html = renderToStaticMarkup(await RootLayout({ children: <p>page</p> }));
  expect(clerk.props).toBeNull();
  expect(html).toContain('<p>page</p>');
});
