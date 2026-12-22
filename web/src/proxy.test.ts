import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { NextRequest, type NextFetchEvent } from 'next/server';

const { verdictHeaders } = vi.hoisted(() => ({ verdictHeaders: { current: {} as Record<string, string> } }));
vi.mock('@clerk/nextjs/server', () => ({
  clerkMiddleware: () => async () => new Response(null, { headers: verdictHeaders.current }),
}));

import proxy from './proxy';

// Built here, not written out: a made-up key, kept out of the secret scanner's way.
const KEY = ['sk', 'live', 'abcDEF123456'].join('_');
const event = () => {
  const waits: Promise<unknown>[] = [];
  return { waits, event: { waitUntil: (p: Promise<unknown>) => waits.push(p) } as unknown as NextFetchEvent };
};
const withSession = () => new NextRequest('https://tutors.example.com/', { headers: { cookie: '__session=secret-token; __client_uat=1' } });
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubEnv('CLERK_SECRET_KEY', `${KEY}\n`);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

test('a session the server signs out is logged with Clerk\'s reason, then the key fetch is probed once', async () => {
  verdictHeaders.current = { 'x-clerk-auth-status': 'signed-out', 'x-clerk-auth-reason': 'unexpected-error' };
  const fetch = vi.fn(async () => { throw new TypeError(`Headers.append: "Bearer ${KEY}\n" is an invalid header value.`); });
  vi.stubGlobal('fetch', fetch);
  const first = event();
  await proxy(withSession(), first.event);
  await Promise.all(first.waits);
  const second = event();
  await proxy(withSession(), second.event);
  expect(second.waits).toHaveLength(0); // at most one probe in a while
  const logged = warn.mock.calls.flat().join('\n');
  expect(logged).toMatch(/signed out a request with a session cookie: \/ reason=unexpected-error/);
  expect(logged).toMatch(/Clerk keys probe: api\.clerk\.com failed: TypeError: .*invalid header value.*secret key sk_live, 21 characters, surrounding-whitespace/);
  expect(logged).not.toMatch(/abcDEF123456|secret-token/);
});

test('signed out without a session cookie: nothing to log', async () => {
  verdictHeaders.current = { 'x-clerk-auth-status': 'signed-out', 'x-clerk-auth-reason': 'session-token-and-uat-missing' };
  await proxy(new NextRequest('https://tutors.example.com/'), event().event);
  expect(warn).not.toHaveBeenCalled();
});
