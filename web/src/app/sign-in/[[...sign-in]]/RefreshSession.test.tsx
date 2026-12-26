// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const auth = vi.hoisted(() => ({ isLoaded: true, isSignedIn: true as boolean, getToken: vi.fn(async () => 'token') }));
vi.mock('@clerk/nextjs', () => ({ SignIn: () => <div>Clerk sign-in</div>, useAuth: () => auth }));

import RefreshSession from './RefreshSession';

const replace = vi.fn();
beforeEach(() => {
  sessionStorage.clear();
  auth.isSignedIn = true;
  auth.getToken.mockClear();
  replace.mockClear();
  vi.stubGlobal('location', { ...window.location, origin: 'http://localhost', search: '', replace });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const show = () => render(<RefreshSession working="Signing you in again…" failed={<div role="alert">card</div>} />);

test('signed in here: a fresh token, then back to the page', async () => {
  window.location.search = '?redirect_url=' + encodeURIComponent('http://localhost/study/circles/c?x=1');
  show();
  expect(screen.getByRole('status').textContent).toBe('Signing you in again…');
  await act(async () => {});
  expect(auth.getToken).toHaveBeenCalledWith({ skipCache: true });
  expect(replace).toHaveBeenCalledWith('/study/circles/c?x=1');
});

test('back to the home page, never off the site or to sign-in', async () => {
  for (const to of ['https://elsewhere.example/x', '/sign-in', '']) {
    sessionStorage.clear(); replace.mockClear();
    window.location.search = to ? '?redirect_url=' + encodeURIComponent(to) : '';
    show();
    await act(async () => {});
    expect(replace).toHaveBeenCalledWith('/');
    cleanup();
  }
});

test('a second refresh within a minute: the error card, not a loop', async () => {
  sessionStorage.setItem('tt-session-refresh', String(Date.now() - 5_000));
  show();
  await act(async () => {});
  expect(auth.getToken).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toBe('card');
});

test('a refresh that fails: the error card', async () => {
  auth.getToken.mockRejectedValueOnce(new Error('no'));
  show();
  await act(async () => {});
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(replace).not.toHaveBeenCalled();
});

test('no session here either: Clerk\'s sign-in', () => {
  auth.isSignedIn = false;
  show();
  expect(screen.getByText('Clerk sign-in')).toBeTruthy();
});
