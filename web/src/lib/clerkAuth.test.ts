import { describe, expect, test } from 'vitest';
import { isVerificationFailure, keyShape, redacted, signInCantWork, verdictOf } from './clerkAuth';

const verdict = (status: string, reason: string) => ({ status, reason, message: '' });

describe('Clerk verdicts', () => {
  test('read from the response, or from the headers forwarded to the page', () => {
    expect(verdictOf(new Headers({ 'x-clerk-auth-status': 'signed-out', 'x-clerk-auth-reason': 'unexpected-error' })))
      .toEqual({ status: 'signed-out', reason: 'unexpected-error', message: '' });
    expect(verdictOf(new Headers({ 'x-middleware-request-x-clerk-auth-status': 'signed-in' })).status).toBe('signed-in');
  });

  test.each([
    ['unexpected-error', true], ['secret-key-invalid', true], ['jwk-remote-failed-to-load', true], ['jwk-kid-mismatch', true],
    ['token-invalid-signature', true], ['token-invalid', true],
    ['token-expired', false], ['session-token-expired', false], ['session-token-missing', false],
    ['session-token-and-uat-missing', false], ['client-uat-but-no-session-token', false], ['', false],
  ])('%s is a verification failure: %s', (reason, expected) => {
    expect(isVerificationFailure(reason)).toBe(expected);
  });

  test('the error card needs signed-out, a session cookie, and a verification failure', () => {
    expect(signInCantWork(verdict('signed-out', 'unexpected-error'), ['__session'])).toBe(true);
    expect(signInCantWork(verdict('signed-out', 'unexpected-error'), ['__session_aB12'])).toBe(true);
    expect(signInCantWork(verdict('signed-out', 'unexpected-error'), ['__client_uat'])).toBe(false);
    expect(signInCantWork(verdict('signed-out', 'session-token-expired'), ['__session'])).toBe(false);
    expect(signInCantWork(verdict('signed-in', ''), ['__session'])).toBe(false);
    expect(signInCantWork(verdict('handshake', 'unexpected-error'), ['__session'])).toBe(false);
  });

  test('the key is described, never shown', () => {
    // Built here, not written out: a made-up key, kept out of the secret scanner's way.
    const key = ['sk', 'live', 'abcDEF123456'].join('_');
    expect(keyShape(key)).toBe('sk_live, 20 characters');
    expect(keyShape(` ${key}\n`)).toBe('sk_live, 22 characters, surrounding-whitespace');
    expect(keyShape(`"${key}"`)).toBe('other, 22 characters, quotes');
    expect(keyShape(undefined)).toBe('missing');
    const text = redacted(`Headers.append: "Bearer ${key}\n" is an invalid header value. ${key}`, key);
    expect(text).not.toContain('abcDEF123456');
    expect(redacted('token sk_test_zzz999 here', undefined)).toBe('token [key] here');
  });
});
