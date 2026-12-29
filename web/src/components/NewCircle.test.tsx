// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';
import type { CreateArea, CreatePlace } from '@/lib/clusterNotebook/types';

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn(), refresh: vi.fn(), back: vi.fn() } }));
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/circles/new', useSearchParams: () => new URLSearchParams() }));

import NewCircle from './NewCircle';

const hill: CreatePlace = { id: 'l1', name: 'Hilltop', kind: 'locality', locationId: 'l1', clusterName: 'Example Cluster' };
const north: CreatePlace = { id: 'n1', name: 'Nucleus A', kind: 'nucleus', locationId: 'set-n1', clusterName: 'Example Cluster' };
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
    await act(async () => { show(<NewCircle places={[hill]} areas={[]} back="/" />); });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('New study circle');
    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    expect(screen.getByText('Hilltop').tagName).toBe('STRONG');
    // The book is found by typing (activity-ui v0.4.0); the first is chosen, one control that opens the list (v0.5.3).
    const book = screen.getByRole('button', { name: 'Book' });
    expect(book.textContent).toMatch(/^Book 1/);
    expect(book.getAttribute('aria-haspopup')).toBe('listbox');
    fireEvent.click(book);
    expect(screen.getAllByRole('option').filter(o => o.textContent?.startsWith('✓')).map(o => o.textContent)).toEqual([expect.stringMatching(/^✓Book 1/)]);
    expect(screen.queryByRole('button', { name: /^Clear / })).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith('/api/activity/study-items?type=sc', expect.anything());
  });

  test('Cancel under the Where list leaves to where + Add was tapped, as the header\'s back does', async () => {
    show(<NewCircle places={[hill, north]} areas={[]} back="/?tab=accompanying" />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(router.replace).toHaveBeenCalledWith('/?tab=accompanying');
  });

  test("Cancel on a step leaves the whole flow, even after choosing where; step 1's Back returns to the choice", async () => {
    show(<NewCircle places={[hill, north]} areas={[]} back="/?tab=accompanying" />);
    await act(async () => fireEvent.click(screen.getByRole('option', { name: 'Nucleus A' })));
    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(router.replace).toHaveBeenCalledWith('/?tab=accompanying');
  });

  test('with several, where comes first, found by typing; back from step 1 returns to the choice', async () => {
    show(<NewCircle places={[hill, north, { ...north, id: 'n2', name: 'Eastgate', locationId: 'set-n2' }]} areas={[]} back="/?tab=accompanying" />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Start a study circle');
    // Before typing, every place in cluster-notebook's order, nuclei and localities apart.
    const choices = () => screen.getByRole('listbox', { name: 'Where choices' });
    expect(within(choices()).getAllByRole('group').map(g => g.textContent)).toEqual(['NucleiNucleus AEastgate', 'LocalitiesHilltop']);
    fireEvent.change(screen.getByRole('combobox', { name: 'Where' }), { target: { value: 'nucleus' } });
    expect(within(choices()).getAllByRole('option').map(o => o.textContent)).toEqual(['Nucleus A']);
    await act(async () => fireEvent.click(screen.getByRole('option', { name: 'Nucleus A' })));
    expect(screen.getByText('Nucleus A').tagName).toBe('STRONG');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(within(choices()).getAllByRole('option')).toHaveLength(3);
    expect(router.replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(router.replace).toHaveBeenCalledWith('/?tab=accompanying');
    expect(router.refresh).not.toHaveBeenCalled();
  });

  test('an Area (#68) opens a list of just the places it leads to; Back returns to the full list; a place opens the flow there', async () => {
    const east: CreatePlace = { ...north, id: 'n2', name: 'Eastgate', locationId: 'set-n2' };
    const valley: CreateArea = { id: 'a1', name: 'North Valley', places: [north, hill] };
    show(<NewCircle places={[hill, north, east]} areas={[valley]} back="/?tab=accompanying" />);
    const choices = (name = 'Where choices') => screen.getByRole('listbox', { name });
    expect(within(choices()).getAllByRole('group').map(g => g.textContent)).toEqual(['NucleiNucleus AEastgate', 'LocalitiesHilltop', 'AreasNorth Valley']);
    // Found by typing, as any place.
    fireEvent.change(screen.getByRole('combobox', { name: 'Where' }), { target: { value: 'valley' } });
    fireEvent.click(screen.getByRole('option', { name: 'North Valley' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Start a study circle');
    expect(within(choices('Where in North Valley choices')).getAllByRole('group').map(g => g.textContent)).toEqual(['NucleiNucleus A', 'LocalitiesHilltop']);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(within(choices()).getAllByRole('option')).toHaveLength(4);
    fireEvent.click(screen.getByRole('option', { name: 'North Valley' }));
    await act(async () => fireEvent.click(screen.getByRole('option', { name: 'Hilltop' })));
    // The flow at that real place, as from the first list: its step 1's Back returns to the Area's list.
    expect(screen.getByText('Hilltop').tagName).toBe('STRONG');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(choices('Where in North Valley choices')).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('option', { name: 'Nucleus A' })));
    for (const label of [/^Next: tutors/, /^Next: participants/, /^Next: review/]) await next(label);
    await next(/^Save/);
    expect(JSON.parse(fetchMock.mock.calls.find(c => c[0] === '/api/activity/changes')![1].body)).toMatchObject({ place: 'n1', action: 'create' });
    expect(router.replace).toHaveBeenCalledWith('/?tab=accompanying');
  });

  test('Cancel on an Area\'s list leaves the whole flow', () => {
    show(<NewCircle places={[hill, north]} areas={[{ id: 'a1', name: 'North Valley', places: [north] }]} back="/" />);
    fireEvent.click(screen.getByRole('option', { name: 'North Valley' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  test('with none, it says so', () => {
    show(<NewCircle places={[]} areas={[]} back="/" />);
    expect(screen.getByText('You can’t start a study circle anywhere now.')).toBeTruthy();
  });

  test('Save sends the circle at its place, then goes back and reads the card again', async () => {
    await act(async () => { show(<NewCircle places={[hill]} areas={[]} back="/" />); });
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
    await act(async () => { show(<NewCircle places={[hill]} areas={[]} back="/" />); });
    fetchMock.mockImplementation((url: string) => (url.startsWith('/api/activity/study-items')
      ? json({ items: [{ name: 'Book 1', shortName: '1', title: null, sequence: 1 }] }) : json({ problem: 'forbidden' }, 403)));
    for (const step of [/Next: tutors/, /Next: participants/, /Next: review/, /^Save$/]) await next(step);
    expect(screen.getByRole('alert').textContent).toBe('You don’t have access to this.');
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('the person search on a step', () => {
  const toTutors = async () => {
    await act(async () => { show(<NewCircle places={[north]} areas={[]} back="/" />); });
    await next(/Next: tutors/);
  };

  test("finds people of the place's cluster through this app's route, with place and age group; a tap adds one", async () => {
    await toTutors();
    vi.useFakeTimers();
    fetchMock.mockImplementation(() => json({ people: [
      { id: 'p1', name: 'Ben Sample', place: 'Nucleus A', homeNucleus: 'Nucleus A', inSrp: true, ageCategory: 'YOUTH' },
      { id: 'p2', name: 'Ben Sample', place: 'Hilltop', homeNucleus: null, inSrp: false, ageCategory: null },
    ] }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a person' }), { target: { value: 'ben s' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(fetchMock.mock.calls.at(-1)![0]).toBe('/api/activity/people?place=n1&q=ben+s&limit=21');
    expect(screen.getByText('Nucleus A · Youth')).toBeTruthy();
    // Someone SRP doesn't have yet: the red dot after the name.
    expect(screen.getAllByRole('img', { name: /SRP/ })).toHaveLength(1);
    await act(async () => fireEvent.click(screen.getByText('Hilltop')));
    expect(screen.getByRole('button', { name: 'Remove Ben Sample' })).toBeTruthy();
    // The box is cleared after a pick, so no "Add “ben s”…" is left to tap twice.
    expect(screen.queryByText(/Add “/)).toBeNull();
  });

  test('says there are more, and why a search failed', async () => {
    await toTutors();
    vi.useFakeTimers();
    fetchMock.mockImplementationOnce(() => json({ people: Array.from({ length: 21 }, (_, i) => ({ id: `p${i}`, name: `A${i}`, place: 'X', homeNucleus: null, inSrp: true, ageCategory: null })) }));
    const box = screen.getByRole('textbox', { name: 'Find a person' });
    fireEvent.change(box, { target: { value: 'aa' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(screen.getAllByText('X')).toHaveLength(20);
    expect(screen.getByText('Keep typing to narrow the list.')).toBeTruthy();
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError('offline')));
    fireEvent.change(box, { target: { value: 'ab' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(screen.getByText('Couldn’t reach the server. Try again in a moment.')).toBeTruthy();
  });
});
