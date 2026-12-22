// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import messages from '../../../../messages/en.json';

const { request } = vi.hoisted(() => ({ request: { headers: {} as Record<string, string>, cookies: [] as string[] } }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers(request.headers),
  cookies: async () => ({ getAll: () => request.cookies.map(name => ({ name, value: 'x' })) }),
}));
vi.mock('@clerk/nextjs', () => ({ SignIn: () => <div>Clerk sign-in</div> }));
vi.mock('next-intl/server', () => ({
  getTranslations: async (ns?: string) => (key: string, values?: Record<string, string>) => {
    const path = (ns ? `${ns}.${key}` : key).split('.');
    const text = path.reduce<unknown>((m, k) => (m as Record<string, unknown>)[k], messages) as string;
    return text.replace(/\{(\w+)\}/g, (_, v) => values?.[v] ?? '');
  },
}));

import SignInPage from './page';

afterEach(cleanup);

test('a session the server cannot verify gets the error card, with the reason in small print', async () => {
  request.headers = { 'x-clerk-auth-status': 'signed-out', 'x-clerk-auth-reason': 'unexpected-error' };
  request.cookies = ['__session', '__client_uat'];
  render(await SignInPage());
  expect(screen.getByRole('alert').textContent).toContain('Signing in didn’t work on our side.');
  expect(screen.getByText('Reason: unexpected-error')).toBeTruthy();
  expect(screen.queryByText('Clerk sign-in')).toBeNull();
});

test('an expired session keeps Clerk\'s sign-in, which recovers it', async () => {
  request.headers = { 'x-clerk-auth-status': 'signed-out', 'x-clerk-auth-reason': 'session-token-expired' };
  request.cookies = ['__session'];
  render(await SignInPage());
  expect(screen.getByText('Clerk sign-in')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});
