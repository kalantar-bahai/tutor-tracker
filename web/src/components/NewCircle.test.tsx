// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';
import type { CreatePlace } from '@/lib/clusterNotebook/types';

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn(), refresh: vi.fn(), back: vi.fn() } }));
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/circles/new', useSearchParams: () => new URLSearchParams() }));

import NewCircle from './NewCircle';
import PersonPicker from './PersonPicker';
import { ActivityUiProvider } from '@kalantar-bahai/activity-ui';

const hill: CreatePlace = { id: 'l1', name: 'Hilltop', kind: 'locality' };
const north: CreatePlace = { id: 'n1', name: 'Northside', kind: 'nucleus' };
const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">{ui}</NextIntlClientProvider>);
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementation((url: string) => (url.startsWith('/api/activity/study-items')
    ? json({ items: [{ name: 'Book 1', shortName: '1', title: 'Reflections', sequence: 1 }, { name: 'Book 2', shortName: '2', title: 'Arising', sequence: 2 }] })
    : json({ change: { id: 'ch9' } })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); fetchMock.mockReset(); Object.values(router).forEach(f => f.mockReset()); vi.useRealTimers(); });

const next = (name: RegExp) => act(async () => fireEvent.click(screen.getByRole('button', { name })));

describe('a new study circle', () => {
  test('with one place it starts there, at step 1 in the activity screens\' words, under this app\'s header', async () => {
    await act(async () => { show(<NewCircle places={[hill]} back="/" />); });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('New study circle');
    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    expect(screen.getByText('Hilltop').tagName).toBe('STRONG');
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('Book 1');
    expect(fetchMock).toHaveBeenCalledWith('/api/activity/study-items?type=sc', expect.anything());
  });

  test('with several, where comes first; back from step 1 returns to the choice', async () => {
    show(<NewCircle places={[hill, north]} back="/?tab=accompanying" />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Start a study circle');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Northside/ })));
    expect(screen.getByText('Northside').tagName).toBe('STRONG');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: /Hilltop/ })).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(router.replace).toHaveBeenCalledWith('/?tab=accompanying');
    expect(router.refresh).not.toHaveBeenCalled();
  });

  test('with none, it says so', () => {
    show(<NewCircle places={[]} back="/" />);
    expect(screen.getByText('You can’t start a study circle anywhere now.')).toBeTruthy();
  });

  test('Save sends the circle at its place, then goes back and reads the card again', async () => {
    await act(async () => { show(<NewCircle places={[hill]} back="/" />); });
    await next(/Next: tutors/);
    await next(/Next: participants/);
    await next(/Next: review/);
    await next(/^Save$/);
    const [url, init] = fetchMock.mock.calls.find(([u]) => u === '/api/activity/changes')!;
    expect(url).toBe('/api/activity/changes');
    expect(JSON.parse(init.body)).toMatchObject({ place: 'l1', action: 'create', activityType: 'sc', studyItem: 'Book 1', facilitators: [], participants: [] });
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(router.refresh).toHaveBeenCalled();
  });

  test('a refusal is shown in this app\'s words, and the step stays', async () => {
    await act(async () => { show(<NewCircle places={[hill]} back="/" />); });
    fetchMock.mockImplementation((url: string) => (url.startsWith('/api/activity/study-items')
      ? json({ items: [{ name: 'Book 1', shortName: '1', title: null, sequence: 1 }] }) : json({ problem: 'forbidden' }, 403)));
    for (const step of [/Next: tutors/, /Next: participants/, /Next: review/, /^Save$/]) await next(step);
    expect(screen.getByRole('alert').textContent).toBe('You don’t have access to this.');
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('the person picker', () => {
  const ui = { client: { studyItems: vi.fn() }, Screen: () => null, PersonPicker };
  const picker = (onPick = vi.fn()) => show(
    <ActivityUiProvider value={ui}><PersonPicker owner={{ place: 'n1', name: 'Northside', cluster: '' }} allowNew={false} onPick={onPick} placeholder="Search everyone in the cluster" /></ActivityUiProvider>,
  );

  test('finds people of the place\'s cluster by name, with place and age group; a tap picks one and clears the search', async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(() => json({ people: [
      { id: 'p1', name: 'Ben Sample', placeName: 'Northside', ageCategory: 'youth' },
      { id: 'p2', name: 'Ben Sample', placeName: 'Hilltop', ageCategory: null },
    ] }));
    const onPick = vi.fn();
    picker(onPick);
    const box = screen.getByRole('searchbox', { name: 'Find a person' });
    fireEvent.change(box, { target: { value: 'b' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.change(box, { target: { value: 'ben s' } });
    expect(screen.getByText('Searching…')).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/activity/people?place=n1&q=ben+s&limit=21');
    expect(screen.getByText('Northside · Youth')).toBeTruthy();
    expect(screen.getByText('Hilltop')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Add Ben Sample' })[1]);
    expect(onPick).toHaveBeenCalledWith({ id: 'p2', name: 'Ben Sample' });
    expect((box as HTMLInputElement).value).toBe('');
  });

  test('says when no one matches, when there are more, and when the search fails', async () => {
    vi.useFakeTimers();
    picker();
    const box = screen.getByRole('searchbox');
    fetchMock.mockImplementationOnce(() => json({ people: [] }));
    fireEvent.change(box, { target: { value: 'zz' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(screen.getByText('No one by that name.')).toBeTruthy();
    fetchMock.mockImplementationOnce(() => json({ people: Array.from({ length: 21 }, (_, i) => ({ id: `p${i}`, name: `A${i}`, placeName: null, ageCategory: null })) }));
    fireEvent.change(box, { target: { value: 'aa' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(screen.getAllByRole('button')).toHaveLength(20);
    expect(screen.getByText('Others match too: type more of the name.')).toBeTruthy();
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError('offline')));
    fireEvent.change(box, { target: { value: 'ab' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(screen.getByRole('alert').textContent).toBe('Couldn’t reach the server. Try again in a moment.');
  });
});
