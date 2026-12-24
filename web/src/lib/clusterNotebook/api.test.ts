import { beforeEach, describe, expect, test, vi } from 'vitest';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('./request', async importOriginal => ({ ...(await importOriginal<typeof import('./request')>()), request }));

import { api, circleCreate, editInsteadOf, NotFoundError } from './api';
import { ClusterNotebookCodedError } from './request';

const book = { key: '1', number: 1, title: 'Reflections' };
const s = (unitNumber: number, number: number, retired = false) => ({ id: `s${unitNumber}-${number}`, unitNumber, unitTitle: null, number, retired });
const member = (attendeeKey: string, individualId: string | null, role = 'participant') => ({ attendeeKey, individualId, displayName: attendeeKey, role });

beforeEach(() => request.mockReset());

describe('circles', () => {
  const circle = {
    id: 'c', title: 'Riverside', unitNumber: null, book, sections: [s(1, 1), s(1, 2)], place: { id: 'n1', kind: 'NUCLEUS' }, changeKinds: [],
    roster: [member('t', 't', 'facilitator'), member('a', 'a'), member('g', null)],
    gatherings: [{ id: 'g2', date: '2026-12-08', sectionIds: ['s1-2'] }, { id: 'g1', date: '2026-12-01', sectionIds: ['s1-1', 's1-2'] }],
  };

  test('a summary counts participants, names those not held, and gives the last gathering', async () => {
    request.mockResolvedValue({ myStudyCircles: [circle] });
    const [summary] = await api.getMyCircles();
    expect(summary.participantCount).toBe(2);
    expect(summary.unheld.map(m => m.attendeeKey)).toEqual(['g']);
    expect(summary.lastGathering).toEqual({ date: '2026-12-08', sections: [s(1, 2)] });
  });

  test('a facilitator is a tutor, and the sections studied are gathered', async () => {
    request.mockResolvedValue({ studyCircle: { ...circle, canRecord: false, canAddNote: true, rosterOthers: 1 } });
    const c = await api.getCircle('c');
    expect(c.roster.map(m => m.role)).toEqual(['tutor', 'participant', 'participant']);
    expect(c.studiedSectionIds).toEqual(['s1-2', 's1-1']);
    expect([c.canRecord, c.canAddNote, c.rosterOthers]).toEqual([false, true, 1]);
  });

  test('a circle says where it is, and whether the caller may change who is in it', async () => {
    request.mockResolvedValue({ studyCircle: { ...circle, canRecord: true, canAddNote: true, rosterOthers: 0, place: { id: 'l1', kind: 'LOCALITY' } } });
    expect(await api.getCircle('c')).toMatchObject({ place: { id: 'l1', kind: 'locality' }, canChangePeople: false });
    request.mockResolvedValue({ studyCircle: { ...circle, canRecord: true, canAddNote: true, rosterOthers: 0, changeKinds: ['ADD_PERSON', 'REMOVE_PERSON'] } });
    expect(await api.getCircle('c')).toMatchObject({ place: { id: 'n1', kind: 'nucleus' }, canChangePeople: true });
    // Only adding or taking off people counts: completing it is another change.
    request.mockResolvedValue({ studyCircle: { ...circle, canRecord: true, canAddNote: true, rosterOthers: 0, changeKinds: ['COMPLETE', 'SUSPEND'] } });
    expect(await api.getCircle('c')).toMatchObject({ canChangePeople: false });
    request.mockResolvedValue({ studyCircle: { ...circle, canRecord: true, canAddNote: true, rosterOthers: 0, changeKinds: ['REMOVE_PERSON'] } });
    expect(await api.getCircle('c')).toMatchObject({ canChangePeople: true });
  });

  test('a circle gives each gathering its note and head count, and each member their progress', async () => {
    request.mockResolvedValue({ studyCircle: {
      ...circle, canRecord: true, canAddNote: true, rosterOthers: 0,
      roster: [{ ...member('t', 't', 'facilitator'), studiedCount: null }, { ...member('a', 'a'), studiedCount: 2 }],
      gatherings: [
        { id: 'g2', date: '2026-12-08', sectionIds: ['s1-2'], attendeeCount: 3, note: 'Good' },
        { id: 'g1', date: '2026-12-01', sectionIds: ['s1-1'], attendeeCount: 2, note: null },
      ],
    } });
    const c = await api.getCircle('c');
    expect(c.gatherings.map(g => [g.attendeeCount, g.note])).toEqual([[3, 'Good'], [2, '']]);
    expect(c.roster.map(m => [m.role, m.studiedCount])).toEqual([['tutor', null], ['participant', 2]]);
  });

  test.each([
    ['getCircle', () => api.getCircle('x'), { studyCircle: null }],
    ['getGathering', () => api.getGathering('x'), { gathering: null }],
    ['getProgress', () => api.getProgress('x'), { participantProgress: null, myStudyCircles: [] }],
    ['getSectionDetail', () => api.getSectionDetail('x', 'y'), { participantSection: null, myStudyCircles: [] }],
  ])('%s: null is not found', async (_, read, answer) => {
    request.mockResolvedValue(answer);
    await expect(read()).rejects.toBeInstanceOf(NotFoundError);
  });
});

test('a gathering without a note has an empty one', async () => {
  request.mockResolvedValue({ gathering: {
    id: 'g', circleId: 'c', date: '2026-12-01', note: null, version: 4, canEdit: true, canDelete: false, attendeesOthers: 0,
    sectionsStudiedInOtherGatherings: ['s1-1'], sections: [s(1, 2)], attendees: [member('a', 'a')],
  } });
  const g = await api.getGathering('g');
  expect([g.note, g.version, g.otherStudiedSectionIds]).toEqual(['', 4, ['s1-1']]);
});

test('progress: notes are given their circle and section', async () => {
  request.mockResolvedValue({
    myStudyCircles: [{ id: 'mine', title: 'My circle' }],
    participantProgress: {
      individualId: 'a', displayName: 'Ana', canAddNote: true, contact: { address: null, phones: ['555-0100'], emails: [] },
      books: [{ book, sectionsSetUp: true, studiedCount: 1, sections: [
        { studied: true, section: s(1, 1), occasions: [{ circleId: 'other', circleTitle: 'Another circle' }] },
        { studied: false, section: s(1, 2), occasions: [] },
      ] }],
      notes: [
        { id: 'n1', text: 'x', createdAt: '2026-12-01T20:00:00Z', authorName: null, circleId: 'other', sectionId: 's1-1' },
        { id: 'n2', text: 'y', createdAt: '2026-12-02T20:00:00Z', authorName: 'Sam', circleId: 'mine', sectionId: null },
        { id: 'n3', text: 'z', createdAt: '2026-12-03T20:00:00Z', authorName: 'Sam', circleId: 'unknown', sectionId: null },
      ],
    },
  });
  const p = await api.getProgress('a');
  expect(p.notes.map(n => [n.circleTitle, n.section?.id ?? null, n.section?.book.key ?? null]))
    .toEqual([['Another circle', 's1-1', '1'], ['My circle', null, null], [null, null, null]]);
  expect(p.books[0].sections).toEqual([{ section: s(1, 1), studied: true }, { section: s(1, 2), studied: false }]);
  expect(p.contact?.phones).toEqual(['555-0100']);
});

test('a section: the times the person tutored it are marked', async () => {
  request.mockResolvedValue({
    myStudyCircles: [],
    participantSection: {
      individualId: 'a', displayName: 'Ana', canAddNote: false, book, section: s(1, 1), notes: [],
      occasions: [
        { date: '2026-12-01', role: 'facilitator', circleId: 'c1', circleTitle: 'Elm', tutors: ['Ana'], gatheringId: null },
        { date: '2026-11-01', role: 'participant', circleId: 'c2', circleTitle: 'Oak', tutors: ['Sam'], gatheringId: 'g' },
      ],
    },
  });
  const d = await api.getSectionDetail('a', 's1-1');
  expect(d.times.map(t => [t.tutored, t.circleTitle, t.gatheringId])).toEqual([[true, 'Elm', null], [false, 'Oak', 'g']]);
  expect(d.canAddNote).toBe(false);
});

describe('saving a gathering', () => {
  const input = { id: null, version: null, circleId: 'c', date: '2026-12-15', attendeeKeys: ['k'], sectionIds: [], note: 'x', clientKey: 'key' };
  const alreadySaved = (version: number) => new ClusterNotebookCodedError('m', 'ALREADY_SAVED', 'm', { gatheringId: 'g', version });

  test('sends the form as saveStudyGathering takes it', async () => {
    request.mockResolvedValue({ saveStudyGathering: { id: 'g', version: 1 } });
    await api.saveGathering(input);
    expect(request.mock.calls[0][1]).toEqual({ circleId: 'c', date: '2026-12-15', attendeeKeys: ['k'], sectionIds: [], note: 'x', gatheringId: null, version: null, clientKey: 'key' });
  });

  test('ALREADY_SAVED, with nothing changed since our save landed: the changes are saved as an edit of it', async () => {
    request.mockRejectedValueOnce(alreadySaved(1)).mockResolvedValueOnce({ saveStudyGathering: { id: 'g', version: 2 } });
    await api.saveGathering(input);
    expect(request.mock.calls[1][1]).toMatchObject({ gatheringId: 'g', version: 1, clientKey: 'key:v1', note: 'x' });
  });

  test('ALREADY_SAVED, when someone has edited it since: STALE, and nothing more is sent', async () => {
    request.mockRejectedValueOnce(alreadySaved(2));
    await expect(api.saveGathering(input)).rejects.toMatchObject({ code: 'STALE' });
    expect(request).toHaveBeenCalledTimes(1);
  });

  test('an edit that landed: the next version', async () => {
    expect(editInsteadOf({ ...input, id: 'g', version: 3 }, alreadySaved(4))).toMatchObject({ id: 'g', version: 4 });
  });

  test('other refusals are passed on', async () => {
    request.mockRejectedValueOnce(new ClusterNotebookCodedError('m', 'NOT_ON_ROSTER', 'm'));
    await expect(api.saveGathering(input)).rejects.toMatchObject({ code: 'NOT_ON_ROSTER' });
  });
});

describe('accompanying', () => {
  const overview = {
    id: 'c', title: 'Riverside', completed: false, unitNumber: null, book, place: { id: 'p1', name: 'Northside' }, startedOn: '2026-09-07',
    tutors: [{ id: 't', name: 'Tia', accountState: 'HAS_ACCOUNT' }, { id: null, name: 'Pat', accountState: 'NO_ACCOUNT' }],
    participantCount: 4, sectionsDone: 3, sectionTotal: 33, lastGatheringOn: '2026-12-08',
  };

  test('circles: place by name, tutors with their account state', async () => {
    request.mockResolvedValue({ studyCircles: [overview] });
    const [c] = await api.getAreaCircles(true);
    expect(request.mock.calls[0][1]).toEqual({ includeCompleted: true, tutorId: null });
    expect(c).toMatchObject({ place: 'Northside', placeId: 'p1', startedOn: '2026-09-07' });
    expect(c.tutors).toEqual([
      { individualId: 't', displayName: 'Tia', account: 'hasAccount' },
      { individualId: null, displayName: 'Pat', account: 'none' },
    ]);
    expect(c).toMatchObject({ participantCount: 4, sectionsDone: 3, sectionTotal: 33, lastGatheringOn: '2026-12-08' });
  });

  test("a tutor's circles: open and completed, for that tutor", async () => {
    request.mockResolvedValue({ studyCircles: [] });
    await api.getTutorCircles('t');
    expect(request.mock.calls[0][1]).toEqual({ includeCompleted: true, tutorId: 't' });
  });

  test('tutors: counts, last gathering, and an invitation; an unknown state shows no icon', async () => {
    request.mockResolvedValue({ studyTutors: [
      { id: 't', name: 'Tia', accountState: 'INVITED', openCircles: 2, completedCircles: 1, lastGatheringOn: null },
      { id: 'u', name: 'Uma', accountState: 'SOMETHING_NEW', openCircles: 0, completedCircles: 0, lastGatheringOn: null },
    ] });
    expect(await api.getStudyTutors()).toEqual([
      { individualId: 't', displayName: 'Tia', account: 'invited', openCircles: 2, completedCircles: 1, lastGatheringOn: null },
      { individualId: 'u', displayName: 'Uma', account: 'none', openCircles: 0, completedCircles: 0, lastGatheringOn: null },
    ]);
  });

  test('canAccompany is passed on', async () => {
    request.mockResolvedValue({ canAccompany: true });
    expect(await api.canAccompany()).toBe(true);
  });
});

describe('starting a study circle (cluster-notebook #625)', () => {
  const change = (over: Record<string, unknown> = {}) => ({
    id: 'ch1', status: 'PENDING', code: null, summary: 'New study circle: Book 1', activityType: 'sc', startDate: '2026-12-20', item: { name: 'Book 1' },
    people: [{ role: 'FACILITATOR', firstName: 'Ana' }, { role: 'PARTICIPANT', firstName: null }, { role: 'FACILITATOR', firstName: 'Bo' }],
    ...over,
  });

  test('a start shows its book, date, participants and tutors\' first names', () => {
    expect(circleCreate(change())).toEqual({
      id: 'ch1', status: 'waiting', summary: 'New study circle: Book 1', book: 'Book 1', startDate: '2026-12-20', participantCount: 1, tutorFirstNames: ['Ana', 'Bo'],
    });
    expect(circleCreate(change({ status: 'SENDING', item: null }))).toMatchObject({ status: 'waiting', book: null });
  });

  test('refused and failed starts are kept; done, cancelled and other activities are not', () => {
    expect(circleCreate(change({ status: 'REFUSED' }))?.status).toBe('refused');
    expect(circleCreate(change({ status: 'FAILED', code: 'SRP_ERROR' }))?.status).toBe('failed');
    expect(circleCreate(change({ status: 'FAILED', code: 'OUTCOME_UNKNOWN' }))?.status).toBe('unknown');
    expect(circleCreate(change({ status: 'DONE' }))).toBeNull();
    expect(circleCreate(change({ status: 'CANCELLED' }))).toBeNull();
    expect(circleCreate(change({ activityType: 'jyg' }))).toBeNull();
  });

  test('dismissing a start sends its change id', async () => {
    request.mockResolvedValue({ dismissActivityChange: { id: 'ch1' } });
    await api.dismissCircleCreate('ch1');
    expect(request.mock.calls[0][1]).toEqual({ changeId: 'ch1' });
  });

  test('places keep their kind', async () => {
    request.mockResolvedValue({ circleCreatePlaces: [{ id: 'n1', name: 'North', kind: 'NUCLEUS' }, { id: 'l1', name: 'Hill', kind: 'LOCALITY' }], myCircleCreates: [change()] });
    const starts = await api.getCircleStarts();
    expect(starts.places.map(p => p.kind)).toEqual(['nucleus', 'locality']);
    expect(starts.creates).toHaveLength(1);
  });

  test('a new circle goes to a nucleus by nucleusId, and anywhere else by placeId', async () => {
    request.mockResolvedValue({ createActivity: { id: 'ch9' } });
    const input = { startDate: '2027-01-10', studyItem: 'Book 2', facilitators: ['t'], participants: ['a', 'b'] };
    expect(await api.startCircle({ ...input, place: { id: 'n1', kind: 'nucleus' } })).toEqual({ id: 'ch9' });
    expect(request.mock.calls[0][1]).toEqual({ ...input, nucleusId: 'n1' });
    await api.startCircle({ ...input, place: { id: 'l1', kind: 'locality' } });
    expect(request.mock.calls[1][1]).toEqual({ ...input, placeId: 'l1' });
  });

  test('the books leave out any with no name', async () => {
    request.mockResolvedValue({ studyItems: [
      { name: 'Book 1', shortName: '1', title: 'Reflections', sequence: 1 }, { name: null, shortName: 'x', title: null, sequence: null },
    ] });
    expect(await api.getStudyItems()).toEqual([{ name: 'Book 1', shortName: '1', title: 'Reflections', sequence: 1 }]);
  });

  test('a found person has a name, their place and age group', async () => {
    request.mockResolvedValue({ individuals: [
      { id: 'p1', firstName: 'Ana', familyName: 'Example', nickname: null, ageCategory: 'JUNIOR_YOUTH', place: { name: 'North' } },
      { id: 'p2', firstName: null, familyName: null, nickname: 'Bo', ageCategory: null, place: null },
    ] });
    expect(await api.searchPeople('l1', 'a', 21)).toEqual([
      { id: 'p1', name: 'Ana Example', placeName: 'North', ageCategory: 'juniorYouth' },
      { id: 'p2', name: 'Bo', placeName: null, ageCategory: null },
    ]);
    expect(request.mock.calls[0][1]).toEqual({ placeId: 'l1', search: 'a', limit: 21 });
  });
});
