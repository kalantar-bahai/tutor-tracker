// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';
import type { ActivityRoster, Circle, CircleMember, CircleRosters } from '@/lib/clusterNotebook/types';

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn(), refresh: vi.fn(), back: vi.fn() } }));
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/circles/c', useSearchParams: () => new URLSearchParams() }));
vi.mock('@/app/actions', () => ({ dismissCircleCreateAction: vi.fn() }));

import Card from './Card';
import { AddPerson, CircleChangeRows, CircleChanging, DeleteCircle, EditDates, EndCircle } from './CircleChanges';
import { CircleRoster } from './CircleView';
import { withWaiting } from '@/lib/waitingRoster';
import { activityDeleteLabel, activityDeleteNotice, ALREADY_SENDING_TEXT, type WaitingChange } from '@kalantar-bahai/activity-ui';

type Person = ActivityRoster['people'][number];
const person = (individualId: string | null, firstName: string, more: Partial<Person> = {}): Person => ({
  individualId, firstName, familyName: 'Example', coFacilitator: null, completed: null, current: true, archivedAt: null, inSrp: true,
  possibleMatch: false, canRemove: individualId !== null, canMarkCurrent: false, ...more,
});
const roster = (people: Person[], others = 0): ActivityRoster => ({ people, others, outsideRegion: 0, total: people.length + others });
const tutors = roster([person('sam', 'Sam'), person('lee', 'Lee', { canRemove: false })]);
const participants = roster([person('ana', 'Ana'), person('nia', 'Nia', { inSrp: false }), person(null, 'Gus')], 2);
type Ending = CircleRosters['ending'];
const ending = (more: Partial<Ending> = {}): Ending => ({
  id: 'c', activityType: 'sc', completed: false, canAddPeopleNotInSrp: false, participants: { others: 2 },
  currentStudyItem: { name: 'Book 1', startDate: '2026-10-01', facilitators: tutors, participants }, completedStudyItems: [],
  changeKinds: ['ADD_PERSON', 'REMOVE_PERSON'], pendingChanges: [], ...more,
});
const circle = (more: Partial<CircleRosters> = {}): CircleRosters => ({
  id: 'c', title: 'Riverside Book 1', completed: false, startDate: '2026-10-01', endDate: null, canAdd: true, canAddNew: false, changes: [], waiting: [], canDelete: false, deleteImpact: null, tutors, participants, ending: ending(), ...more,
});
// The circle page's own roster (getCircle), the same people as the rosters above.
const member = (displayName: string, individualId: string | null, role: CircleMember['role'], more: Partial<CircleMember> = {}): CircleMember =>
  ({ attendeeKey: `k-${displayName}`, individualId, displayName, role, studiedCount: null, inSrp: true, possibleMatch: false, completed: null, ...more });
const page: Circle = {
  id: 'c', title: 'Riverside Book 1', book: null, unitNumber: null, sections: [], place: { id: 'n1', kind: 'nucleus', clusterName: 'Example Cluster' },
  canChangePeople: true, deleteOffered: false, editOffered: false, canRecord: true, canAddNote: true, rosterOthers: 2, completed: false, suspended: false, gatheringNotes: [], studiedSectionIds: [], gatherings: [],
  summary: { id: 'c', title: 'c', completed: false, suspended: false, book: null, unitNumber: null, place: 'Nucleus A', placeId: 'n', startedOn: null, tutors: [], participantCount: 0, sectionsDone: 0, sectionTotal: 0, lastGatheringOn: null, completedOn: null, startedOnPrecision: null, completedOnPrecision: null, participantsCompleted: null, participantsOnLastBook: null },
  roster: [
    member('Sam Example', 'sam', 'tutor'), member('Lee Example', 'lee', 'tutor'), member('Ana Example', 'ana', 'participant', { studiedCount: 1 }),
    member('Nia Example', 'nia', 'participant', { inSrp: false }), member('Gus Example', null, 'participant'),
  ],
};
const GUIDE = { total: 10, people: [
  { key: 'k-ana', name: 'Ana Example', inSrp: true, possibleMatch: false, studied: 7 },
  { key: 'k-nia', name: 'Nia Example', inSrp: false, possibleMatch: false, studied: null },
] };
// As the circle page puts them together.
const show = (c = circle()) => render(
  <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
    <CircleChanging rosters={c} placeId="n1" clusterName="Example Cluster" guide={GUIDE}>
      <EditDates />
      <CircleChangeRows />
      <Card title="Tutors" action={<AddPerson role="FACILITATOR" />}><CircleRoster circle={{ ...page, roster: withWaiting(page.roster, c) }} role="tutor" /></Card>
      <Card title="Participants" action={<AddPerson role="PARTICIPANT" />}><CircleRoster circle={{ ...page, roster: withWaiting(page.roster, c) }} role="participant" /></Card>
      <EndCircle />
    </CircleChanging>
  </NextIntlClientProvider>,
);
const onPage = () => screen.getByRole('heading', { level: 2, name: 'Participants' });
const TEMPLATE = {
  individual: { id: '', firstName: null, familyName: null, middleNames: null, nickname: null, inSrp: false, place: null, placeSync: null, ageCategory: null, household: null },
  firstName: null, familyName: null, sex: null, birthdate: null, birthdateIsEstimated: null, address: null, phones: [], emails: [], devotionalHost: null,
  estimatedAge: null, canEdit: true, srp: null, fieldSync: [], addressParts: null, location: null, items: [], contacts: [], canEditContacts: true,
  homeNucleus: null, rolesAt: [], comment: null, canMove: true, canAddNote: false, addsAsTutor: true,
};
const PLACES = [
  { id: 'n1', name: 'Nucleus A', kind: 'NUCLEUS', locationId: 'set-n1', clusterName: 'Example Cluster' },
  { id: 'l1', name: 'Hilltop', kind: 'LOCALITY', locationId: 'l1', clusterName: 'Example Cluster' },
  { id: 'n9', name: 'Faraway', kind: 'NUCLEUS', locationId: 'set-n9', clusterName: 'Other Cluster' },
];
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const fetchMock = vi.fn();
const posted = () => fetchMock.mock.calls.filter(([u]) => u === '/api/activity/changes').map(([, init]) => JSON.parse(init.body));

beforeEach(() => { Element.prototype.scrollIntoView = () => {}; vi.stubGlobal('fetch', fetchMock); fetchMock.mockImplementation(() => json({ change: { id: 'ch9' } })); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); fetchMock.mockReset(); Object.values(router).forEach(f => f.mockReset()); vi.useRealTimers(); });

describe("changing a circle's people on its page (#59)", () => {
  test('"−" on each roster row cluster-notebook lets them take off, beside the row\'s own link', () => {
    show();
    const removes = screen.getAllByRole('button', { name: /^Remove / }).map(b => b.getAttribute('aria-label'));
    // Lee: canRemove false. Gus: no record here.
    expect(removes).toEqual([
      'Remove Sam Example (no longer tutoring)', 'Remove Ana Example (no longer attending)', 'Remove Nia Example (no longer attending)',
    ]);
    const remove = screen.getByRole('button', { name: 'Remove Ana Example (no longer attending)' });
    const link = within(remove.closest('li')!).getByRole('link');
    expect(link.getAttribute('href')).toBe('/people/ana');
    expect(link.contains(remove)).toBe(false);
    expect(screen.getAllByRole('img', { name: /SRP/ })).toHaveLength(1);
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

  test('each card\'s "+ Add" adds its role (#64); only when cluster-notebook allows adding', () => {
    show();
    expect(screen.getByRole('button', { name: 'Add a participant' }).textContent).toBe('+ Add');
    expect(screen.getByRole('button', { name: 'Add a tutor' }).textContent).toBe('+ Add');
    expect(screen.queryByText('+ Add a tutor')).toBeNull();
    cleanup();
    show(circle({ canAdd: false }));
    expect(screen.queryAllByRole('button', { name: /Add a / })).toEqual([]);
  });

  test('"+ Add" opens the search; a tap adds them and comes back, read again', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Add a participant' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Add a participant');
    vi.useFakeTimers();
    fetchMock.mockImplementation((url: string) => (url.startsWith('/api/activity/people')
      ? json({ people: [{ id: 'jo', name: 'Jo Example', place: 'Hilltop', homeNucleus: null, inSrp: true, ageCategory: 'ADULT' },
        { id: 'ana', name: 'Ana Example', place: 'Nucleus A', homeNucleus: 'Nucleus A', inSrp: true, ageCategory: null }] })
      : json({ change: { id: 'ch9' } })));
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a person' }), { target: { value: 'ex' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    // Already on it: said here, nothing sent.
    await act(async () => fireEvent.click(screen.getByText('Nucleus A')));
    expect(screen.getByText('Ana Example is already a participant.')).toBeTruthy();
    expect(posted()).toEqual([]);
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a person' }), { target: { value: 'jo' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    await act(async () => fireEvent.click(screen.getByText('Hilltop · Adult')));
    expect(posted()).toEqual([{ place: 'n1', action: 'add', activityId: 'c', individualId: 'jo', role: 'PARTICIPANT' }]);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    // Back on the circle page.
    expect(onPage()).toBeTruthy();
  });

  test('no "Add “name”…" where cluster-notebook doesn\'t allow someone SRP doesn\'t have', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Add a participant' }));
    vi.useFakeTimers();
    fetchMock.mockImplementation(() => json({ people: [] }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a person' }), { target: { value: 'Rae' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(screen.queryByRole('button', { name: /Add “Rae”/ })).toBeNull();
  });

  test('"Add “name”…" opens the tutor\'s person form; Save makes them here only, then adds them to the circle', async () => {
    show(circle({ canAddNew: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a participant' }));
    vi.useFakeTimers();
    const made = { ...TEMPLATE, firstName: 'Rae', individual: { ...TEMPLATE.individual, id: 'new-1', firstName: 'Rae', familyName: 'Example', place: { name: 'Nucleus A', type: 'SETTING' } } };
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url.startsWith('/api/activity/people?')) return json({ people: [] });
      if (url.startsWith('/api/activity/person-template?')) return json({ details: TEMPLATE });
      if (url === '/api/activity/create-places') return json({ places: PLACES });
      if (url === '/api/activity/people' && init?.method === 'POST') return json({ details: made });
      return json({ change: { id: 'ch9' } });
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a person' }), { target: { value: 'Rae Example' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add “Rae Example”…' })));
    expect(fetchMock.mock.calls.map(([u]) => u)).toContain('/api/activity/person-template?cluster=Example%20Cluster');
    // A tutor's form: "Where" from their places in this cluster, and no note.
    // Found by typing (activity-ui v0.4.0): the whole list shows before typing.
    const where = screen.getByRole('listbox', { name: 'Where choices' });
    expect(within(where).getAllByRole('option').map(o => o.textContent)).toEqual(['Hilltop', 'Nucleus A']);
    fireEvent.click(within(where).getByRole('option', { name: 'Nucleus A' }));
    fireEvent.click(screen.getByLabelText(/^Female/));
    fireEvent.click(screen.getByRole('button', { name: 'Estimated age' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Estimated age' }), { target: { value: '30' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    const sent = fetchMock.mock.calls.filter(([u, init]) => u === '/api/activity/people' && init?.method === 'POST').map(([, init]) => JSON.parse(init.body));
    expect(sent).toEqual([{ cluster: 'Example Cluster', place: 'set-n1', patch: expect.objectContaining({ firstName: 'Rae', familyName: 'Example', sex: 'FEMALE' }) }]);
    expect(posted()).toEqual([{ place: 'n1', action: 'add', activityId: 'c', individualId: 'new-1', role: 'PARTICIPANT' }]);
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
    expect(onPage()).toBeTruthy();
  });

  test('where the caller may not change its people (no rosters read), nothing to add or change shows', () => {
    render(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <CircleChangeRows />
        <Card title="Tutors" action={<AddPerson role="FACILITATOR" />}><CircleRoster circle={page} role="tutor" /></Card>
        <Card title="Participants" action={<AddPerson role="PARTICIPANT" />}><CircleRoster circle={page} role="participant" /></Card>
      </NextIntlClientProvider>,
    );
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.getByText('Ana Example')).toBeTruthy();
  });

  // cluster-notebook's waiting change (#122): an add or removal of one person.
  const waiting = (id: string, kind: 'ADD_PERSON' | 'REMOVE_PERSON', individualId: string, name: string, role: 'FACILITATOR' | 'PARTICIPANT', status = 'PENDING'): WaitingChange => ({
    id, kind, status, requestedAt: `2026-12-29T1${id.length}:00:00Z`, endDate: null, item: null, next: null,
    people: [{ individualId, name, role, completed: null, continues: null }],
  });
  const rows = (name: string) => within(screen.getByRole('heading', { level: 2, name }).closest('section')!).getAllByRole('listitem').map(li => li.textContent);

  test('a waiting add shows on its roster at once, with no mark; its "−" takes it back before it is sent (#122)', async () => {
    show(circle({ waiting: [waiting('w1', 'ADD_PERSON', 'jo', 'Jo Example', 'PARTICIPANT'), waiting('w22', 'ADD_PERSON', 'bo', 'Bo Example', 'FACILITATOR')] }));
    // Last in its role, with its "−" ("−" ends a row that has one; "›" one that opens a progress page).
    expect(rows('Participants').slice(0, 4)).toEqual(['Ana Example ›−', 'Nia Example−', 'Gus Examplenot in the cluster’s records yet', 'Jo Example−']);
    expect(rows('Tutors')).toEqual(['Sam Example−', 'Lee Example', 'Bo Example−']);
    expect(screen.queryByRole('status')).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /^Remove Jo Example/ })));
    expect(posted()).toEqual([{ place: 'n1', action: 'cancel', changeId: 'w1' }]);
    expect(router.refresh).toHaveBeenCalled();
  });

  test('once it is being sent, no "−"; too late to take back, it says so and reads the page again', async () => {
    show(circle({ waiting: [waiting('w1', 'ADD_PERSON', 'jo', 'Jo Example', 'PARTICIPANT', 'SENDING'), waiting('w22', 'ADD_PERSON', 'bo', 'Bo Example', 'PARTICIPANT')] }));
    expect(screen.queryByRole('button', { name: /^Remove Jo Example/ })).toBeNull();
    fetchMock.mockImplementation(() => json({ problem: 'alreadySending' }, 409));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /^Remove Bo Example/ })));
    expect(screen.getByRole('alert').textContent).toBe(ALREADY_SENDING_TEXT);
    expect(router.refresh).toHaveBeenCalled();
  });

  test('a waiting removal takes them off the roster at once; a refused one is listed, to dismiss', () => {
    show(circle({ waiting: [waiting('w1', 'REMOVE_PERSON', 'ana', 'Ana Example', 'PARTICIPANT'), waiting('w22', 'REMOVE_PERSON', 'lee', 'Lee Example', 'FACILITATOR', 'REFUSED')],
      changes: [{ id: 'w22', status: 'refused', summary: 'Remove Lee Example' }] }));
    expect(rows('Participants').some(r => r?.startsWith('Ana'))).toBe(false);
    expect(rows('Tutors')).toEqual(['Sam Example−', 'Lee Example']);
    expect(screen.getByText('SRP refused “Remove Lee Example”. It was undone.')).toBeTruthy();
  });

  test('changes waiting for SRP show above the roster; refused and failed ones in full sentences, with Dismiss', () => {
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

describe('ending a circle on its page (#60)', () => {
  const ends = ending({ changeKinds: ['ADD_PERSON', 'REMOVE_PERSON', 'COMPLETE', 'SUSPEND'] });

  test('"Complete <book>" and Suspend only where cluster-notebook offers them, and not while an ending waits for SRP', () => {
    show();
    expect(screen.queryByRole('button', { name: /^Complete / })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Suspend' })).toBeNull();
    cleanup();
    show(circle({ ending: ends }));
    expect(screen.getByRole('button', { name: 'Complete Book 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Suspend' })).toBeTruthy();
    cleanup();
    // A completion waiting for SRP: no ending, and no adding or taking off either (cluster-notebook takes nothing else).
    show(circle({ ending: { ...ends, pendingChanges: [{ kind: 'COMPLETE', status: 'PENDING' }] } }));
    expect(screen.queryByRole('button', { name: /^Complete / })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Suspend' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a participant' })).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^Remove / })).toEqual([]);
  });

  test("Complete: the date, then who completed it with the guide above; Save sends it and reads the page again", async () => {
    show(circle({ ending: ends }));
    fireEvent.click(screen.getByRole('button', { name: 'Complete Book 1' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Complete Book 1');
    fireEvent.click(screen.getByRole('button', { name: 'Next: who completed it' }));
    // The guide: what each participant recorded, a guide only.
    expect(screen.getByText('Sections recorded')).toBeTruthy();
    expect(screen.getByText('7 of 10 sections')).toBeTruthy();
    expect(screen.getByText('none recorded')).toBeTruthy();
    expect(screen.getByText('A guide only: who completed it is your call.')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: /Nia Example/ }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /^Save: Book 1 completed/ })));
    expect(posted()).toEqual([expect.objectContaining({
      place: 'n1', action: 'complete', activityId: 'c', next: null,
      marks: [{ individualId: 'ana', completed: true }, { individualId: 'nia', completed: false }], addedBefore: [],
    })]);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    expect(onPage()).toBeTruthy();
  });

  test('Suspend: a refusal stays on the screen in this app\'s words; Cancel returns to the circle', async () => {
    show(circle({ ending: ends }));
    fireEvent.click(screen.getByRole('button', { name: 'Suspend' }));
    fetchMock.mockImplementation(() => json({ problem: 'notYetAvailable' }, 422));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /^Suspend / })));
    expect(posted()).toEqual([expect.objectContaining({ action: 'suspend', activityId: 'c' })]);
    expect(screen.getByRole('alert').textContent).toBe('This can’t be sent to SRP yet. Try again later, or ask your coordinator.');
    expect(router.refresh).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onPage()).toBeTruthy();
  });

  test('a waiting or refused ending names whom it keeps here only (cn #647)', () => {
    show(circle({ ending: ends, changes: [
      { id: 'w', status: 'waiting', summary: 'Complete Riverside Book 1 (2 completed)', keptHere: ['Nia Example', 'Gus Example'] },
      { id: 'r', status: 'refused', summary: 'Suspend Riverside Book 1', keptHere: [] },
    ] }));
    expect(screen.getAllByText(/^Kept here only/).map(e => e.textContent)).toEqual(['Kept here only, not sent to SRP: Nia Example, Gus Example']);
  });
});

describe('deleting a circle on its page (#124, cn #762, owner\'s Q32)', () => {
  const showDelete = (c = circle()) => render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <CircleChanging rosters={c} placeId="n1" clusterName="Example Cluster" guide={GUIDE}><DeleteCircle /></CircleChanging>
    </NextIntlClientProvider>,
  );
  const deletable = circle({ canDelete: true, deleteImpact: { gatherings: 2, gatheringNotes: 1, tutorNotes: 2 } });
  const open = () => fireEvent.click(screen.getByRole('button', { name: /Danger Zone/ }));
  const confirm = (name: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value: name } });

  test('only where cluster-notebook says they may delete it', () => {
    showDelete();
    expect(screen.queryByRole('button', { name: /Danger Zone/ })).toBeNull();
  });

  test("activity-ui's Danger Zone in nucleus-assistant's words: what goes with it, and its name typed before the button works", () => {
    showDelete(deletable);
    open();
    expect(screen.getByText(activityDeleteNotice('sc'))).toBeTruthy();
    expect(screen.getByText('2 gatherings and 3 notes go with it')).toBeTruthy();
    const button = screen.getByRole('button', { name: activityDeleteLabel('sc') }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    confirm('Riverside Book 1');
    expect(button.disabled).toBe(false);
  });

  test('deleted at once (SRP didn\'t have it): back to My circles; else read again, to show it waiting', async () => {
    fetchMock.mockImplementation(() => json({ change: { id: 'd1', done: true } }));
    showDelete(deletable);
    open(); confirm('Riverside Book 1');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: activityDeleteLabel('sc') })));
    expect(fetchMock.mock.calls.filter(([u]) => u === '/api/activity/delete').map(([, init]) => JSON.parse(init.body))).toEqual([{ activityId: 'c' }]);
    expect(router.replace).toHaveBeenCalledWith('/');
    cleanup();
    fetchMock.mockImplementation(() => json({ change: { id: 'd1', done: false } }));
    showDelete(deletable);
    open(); confirm('Riverside Book 1');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: activityDeleteLabel('sc') })));
    expect(router.refresh).toHaveBeenCalled();
  });

  test('while a delete waits for SRP, no "+ Add", "−" or ending is offered (cn #762 refuses them)', () => {
    const del: WaitingChange = { id: 'd1', kind: 'DELETE', status: 'PENDING', requestedAt: '2026-12-29T10:00:00Z', endDate: null, item: null, next: null, people: [] };
    show(circle({ waiting: [del], ending: ending({ changeKinds: ['ADD_PERSON', 'REMOVE_PERSON', 'COMPLETE', 'SUSPEND'] }) }));
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  test("a refusal says why, in this app's words", async () => {
    fetchMock.mockImplementation(() => json({ problem: 'partOfMerge' }, 422));
    showDelete(deletable);
    open(); confirm('Riverside Book 1');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: activityDeleteLabel('sc') })));
    expect(screen.getByRole('alert').textContent).toBe('This circle is part of a merge of records. Finish or abandon the merge first.');
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('editing an ended circle (#130): only what changeKinds offers, in activity-ui\'s screens and words', () => {
  const EDITS = ['ENDED_ADD', 'ENDED_REMOVE', 'ENDED_CURRENT', 'ACTIVITY_DATES'];
  const endedTutors = roster([person('sam', 'Sam', { canRemove: false, canMarkCurrent: true }), person('lee', 'Lee', { canRemove: false, canMarkCurrent: true, current: false })]);
  const endedParticipants = roster([person('ana', 'Ana', { canRemove: false, completed: true }), person('nia', 'Nia', { inSrp: false, canRemove: false }), person(null, 'Gus')], 2);
  const book = { name: 'Book 1', startDate: '2026-01-01', facilitators: endedTutors, participants: endedParticipants };
  const ended = (changeKinds = EDITS, more: Partial<CircleRosters> = {}) => circle({
    completed: true, startDate: '2026-01-01', endDate: '2026-06-01', canAdd: false, tutors: endedTutors, participants: endedParticipants,
    ending: ending({ completed: true, currentStudyItem: null, completedStudyItems: [book], changeKinds }), ...more,
  });

  test('nothing to edit unless offered', () => {
    show(ended([]));
    expect(screen.queryAllByRole('button', { name: /^Add a |^Remove |Change dates/ })).toEqual([]);
    expect(screen.queryAllByRole('checkbox')).toEqual([]);
  });

  test('"−" for whoever is in SRP with a record here; it asks once in the row, then sends; Cancel sends nothing', async () => {
    show(ended());
    expect(screen.getAllByRole('button', { name: /^Remove / }).map(b => b.getAttribute('aria-label'))).toEqual([
      'Remove Sam Example (no longer tutoring)', 'Remove Lee Example (no longer tutoring)', 'Remove Ana Example (no longer attending)',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Ana Example (no longer attending)' }));
    const ask = screen.getByRole('group', { name: 'Remove from this finished activity? Their completion goes too.' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('group')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Ana Example (no longer attending)' }));
    await act(async () => fireEvent.click(within(screen.getByRole('group')).getByRole('button', { name: 'Remove' })));
    expect(posted()).toEqual([{ place: 'n1', action: 'endedRemove', activityId: 'c', individualId: 'ana', role: 'PARTICIPANT' }]);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  test("a tutor's Current tick sends the mark; unticked, SRP no longer credits them; a refusal in activity-ui's words", async () => {
    show(ended());
    const lee = screen.getByRole('checkbox', { name: 'Lee Example current' }) as HTMLInputElement;
    expect(lee.checked).toBe(false);
    expect(within(lee.closest('li')!).getByText('SRP no longer credits them for the book.')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /Ana/ })).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole('checkbox', { name: 'Sam Example current' })));
    expect(posted()).toEqual([{ place: 'n1', action: 'endedCurrent', activityId: 'c', individualId: 'sam', role: 'FACILITATOR', current: false }]);
    fetchMock.mockImplementation(() => json({ problem: 'edit.SC_TUTOR_CURRENT_HELD' }, 422));
    await act(async () => fireEvent.click(lee));
    expect(screen.getByRole('alert').textContent).toBe("A tutor's Current mark can't be changed here now. Ask an Administrator to change it in SRP.");
  });

  test("a waiting add is drawn with the mark sent; its \"−\" takes it back at once, unasked (#132)", async () => {
    const waiting = [{ id: 'w', kind: 'ENDED_ADD', status: 'PENDING', requestedAt: '2026-12-29T10:00:00Z', endDate: null, item: null, next: null,
      items: [{ name: 'Book 1', startDate: '2026-01-01', completed: false }],
      people: [{ individualId: 'bo', name: 'Bo Example', role: 'PARTICIPANT' as const, completed: null, continues: null }] }];
    show(ended(EDITS, { waiting }));
    const row = screen.getByText('Bo Example').closest('li')!;
    expect(within(row).getByText('not completed')).toBeTruthy();
    await act(async () => fireEvent.click(within(row).getByRole('button', { name: /^Remove Bo Example/ })));
    expect(screen.queryByRole('group')).toBeNull();
    expect(posted()).toEqual([{ place: 'n1', action: 'cancel', changeId: 'w' }]);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  test('a waiting Current mark is drawn as asked', () => {
    const waiting = [{ id: 'w', kind: 'ENDED_CURRENT', status: 'PENDING', requestedAt: '2026-12-29T10:00:00Z', endDate: null, item: null, next: null,
      people: [{ individualId: 'lee', name: 'Lee', role: 'FACILITATOR' as const, completed: null, continues: null, current: true }] }];
    show(ended(EDITS, { waiting }));
    expect((screen.getByRole('checkbox', { name: 'Lee Example current' }) as HTMLInputElement).checked).toBe(true);
  });

  test('"+ Add" opens the finished-activity add: a participant goes on with the Completed mark', async () => {
    fetchMock.mockImplementation((url: string) => (url.startsWith('/api/activity/people')
      ? json({ people: [{ id: 'bo', name: 'Bo Example', place: 'Nucleus A', homeNucleus: null, inSrp: true, ageCategory: null }] })
      : json({ change: { id: 'ch9' } })));
    show(ended());
    fireEvent.click(screen.getByRole('button', { name: 'Add a participant' }));
    expect(screen.getByRole('heading', { name: 'Add a participant' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Add person/ })).toBeNull();
  });

  test('"Change dates" opens the dates screen; Save sends what changed', async () => {
    show(ended());
    fireEvent.click(screen.getByRole('button', { name: 'Change dates' }));
    expect(screen.getByRole('heading', { name: 'Dates' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('End'), { target: { value: '2026-06-02' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(posted()).toEqual([{ place: 'n1', action: 'dates', activityId: 'c', startDate: null, endDate: '2026-06-02' }]);
    expect(onPage()).toBeTruthy();
  });

  test('an open circle offers its start date only, with ACTIVITY_DATES; no Current tick or ended add', () => {
    show(circle({ ending: ending({ changeKinds: ['ACTIVITY_DATES'] }), canAdd: false }));
    fireEvent.click(screen.getByRole('button', { name: 'Change dates' }));
    expect(screen.getByLabelText('Start')).toBeTruthy();
    expect(screen.queryByLabelText('End')).toBeNull();
  });

  test('while a delete waits, nothing to edit', () => {
    const waiting = [{ id: 'd', kind: 'DELETE', status: 'PENDING', requestedAt: '2026-12-29T10:00:00Z', endDate: null, item: null, next: null, people: [] }];
    show(ended(EDITS, { waiting }));
    expect(screen.queryAllByRole('button', { name: /^Add a |^Remove |Change dates/ })).toEqual([]);
    expect(screen.queryAllByRole('checkbox')).toEqual([]);
  });
});

describe('the refusals of an edit (#130)', () => {
  test("each is activity-ui's words", async () => {
    const { ACTIVITY_EDIT_REFUSALS } = await import('@kalantar-bahai/activity-ui');
    const { EDIT_REFUSALS } = await import('@/lib/problem');
    for (const code of EDIT_REFUSALS) expect(messages.problem.edit[code]).toBe(ACTIVITY_EDIT_REFUSALS[code]);
    expect(Object.keys(messages.problem.edit).sort()).toEqual([...EDIT_REFUSALS].sort());
  });
});
