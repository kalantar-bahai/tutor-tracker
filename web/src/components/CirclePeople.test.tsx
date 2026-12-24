// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';
import type { ActivityRoster, CircleRosters } from '@/lib/clusterNotebook/types';

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn(), refresh: vi.fn(), back: vi.fn() } }));
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/circles/c/people', useSearchParams: () => new URLSearchParams() }));
vi.mock('@/app/actions', () => ({ dismissCircleCreateAction: vi.fn() }));

import CirclePeople from './CirclePeople';

type Person = ActivityRoster['people'][number];
const person = (individualId: string | null, firstName: string, more: Partial<Person> = {}): Person => ({
  individualId, firstName, familyName: 'Example', coFacilitator: null, completed: null, current: true, archivedAt: null, inSrp: true,
  possibleMatch: false, canRemove: individualId !== null, ...more,
});
const roster = (people: Person[], others = 0): ActivityRoster => ({ people, others, outsideRegion: 0, total: people.length + others });
const circle = (more: Partial<CircleRosters> = {}): CircleRosters => ({
  id: 'c', title: 'Riverside Book 1', canAdd: true, changes: [],
  tutors: roster([person('sam', 'Sam'), person('lee', 'Lee', { canRemove: false })]),
  participants: roster([person('ana', 'Ana'), person('nia', 'Nia', { inSrp: false }), person(null, 'Gus')], 2),
  ...more,
});
const show = (c = circle()) => render(
  <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC"><CirclePeople circle={c} placeId="n1" back="/circles/c" /></NextIntlClientProvider>,
);
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const fetchMock = vi.fn();
const posted = () => fetchMock.mock.calls.filter(([u]) => u === '/api/activity/changes').map(([, init]) => JSON.parse(init.body));

beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockImplementation(() => json({ change: { id: 'ch9' } })); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); fetchMock.mockReset(); Object.values(router).forEach(f => f.mockReset()); vi.useRealTimers(); });

describe("a circle's people", () => {
  test('tutors and participants, with "−" only where cluster-notebook allows, and who else there is', () => {
    show();
    expect(screen.getByRole('heading', { level: 2, name: 'Tutors' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Participants' })).toBeTruthy();
    const removes = screen.getAllByRole('button', { name: /^Remove / }).map(b => b.getAttribute('aria-label'));
    expect(removes).toEqual([
      'Remove Sam Example (no longer tutoring)', 'Remove Ana Example (no longer attending)', 'Remove Nia Example (no longer attending)',
    ]);
    expect(screen.getByText("and 2 others you can't see")).toBeTruthy();
    expect(screen.getAllByRole('img', { name: /SRP/ })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/circles/c');
  });

  test('"+ Add" only when cluster-notebook allows adding', () => {
    show();
    expect(screen.getAllByRole('button', { name: /^Add a / }).map(b => b.getAttribute('aria-label'))).toEqual(['Add a tutor', 'Add a participant']);
    cleanup();
    show(circle({ canAdd: false }));
    expect(screen.queryAllByRole('button', { name: /^Add a / })).toEqual([]);
  });

  test('"−" asks cluster-notebook to take them off, then reads the page again; a refusal says why', async () => {
    show();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Remove Ana Example (no longer attending)' })));
    expect(posted()).toEqual([{ place: 'n1', action: 'remove', activityId: 'c', individualId: 'ana', role: 'PARTICIPANT' }]);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    fetchMock.mockImplementation(() => json({ problem: 'changePending' }, 422));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Remove Sam Example (no longer tutoring)' })));
    expect(posted()[1]).toMatchObject({ individualId: 'sam', role: 'FACILITATOR' });
    expect(screen.getByRole('alert').textContent).toBe('Another change to this circle is still being sent to SRP. Try again once it’s done.');
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  test('"+ Add" opens the search; a tap adds them and comes back, read again', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Add a participant' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Add a participant');
    vi.useFakeTimers();
    fetchMock.mockImplementation((url: string) => (url.startsWith('/api/activity/people')
      ? json({ people: [{ id: 'jo', name: 'Jo Example', place: 'Hilltop', homeNucleus: null, inSrp: true, ageCategory: 'ADULT' },
        { id: 'ana', name: 'Ana Example', place: 'Northside', homeNucleus: 'Northside', inSrp: true, ageCategory: null }] })
      : json({ change: { id: 'ch9' } })));
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a person' }), { target: { value: 'ex' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    // Already on it: said here, nothing sent.
    await act(async () => fireEvent.click(screen.getByText('Northside')));
    expect(screen.getByText('Ana Example is already a participant.')).toBeTruthy();
    expect(posted()).toEqual([]);
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a person' }), { target: { value: 'jo' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    await act(async () => fireEvent.click(screen.getByText('Hilltop · Adult')));
    expect(posted()).toEqual([{ place: 'n1', action: 'add', activityId: 'c', individualId: 'jo', role: 'PARTICIPANT' }]);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { level: 2, name: 'Participants' })).toBeTruthy();
  });

  test("a refused add stays on the search, in this app's words", async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Add a tutor' }));
    vi.useFakeTimers();
    fetchMock.mockImplementation((url: string) => (url.startsWith('/api/activity/people')
      ? json({ people: [{ id: 'jo', name: 'Jo Example', place: 'Hilltop', homeNucleus: null, inSrp: true, ageCategory: null }] })
      : json({ problem: 'forbidden' }, 403)));
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a person' }), { target: { value: 'jo' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    await act(async () => fireEvent.click(screen.getByText('Hilltop')));
    expect(screen.getByRole('alert').textContent).toBe('You don’t have access to this.');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Add a tutor');
    // Back leaves the search.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Tutors' })).toBeTruthy();
  });

  test('changes waiting for SRP show above the lists; refused and failed ones in full sentences, with Dismiss', () => {
    show(circle({ changes: [
      { id: 'a', status: 'waiting', summary: 'Add Jo Example' }, { id: 'b', status: 'refused', summary: 'Remove Ana Example' },
      { id: 'c', status: 'unknown', summary: 'Add Bo Example' },
    ] }));
    expect(screen.getByRole('status').textContent).toBe('Sending to SRP: “Add Jo Example”.');
    expect(screen.getByText('SRP refused “Remove Ana Example”. It was undone.')).toBeTruthy();
    expect(screen.getByText(/SRP didn’t answer, so “Add Bo Example” may or may not be in SRP/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Dismiss' }).map(b => b.getAttribute('aria-describedby'))).toEqual(['change-b', 'change-c']);
  });
});
