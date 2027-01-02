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
    completed: false, studiedSectionIds: ['s1-2', 's1-1'], gatheringNotes: [],
    summary: {
      id: 'c', title: 'Riverside', completed: false, suspended: false, unitNumber: null, book, startedOn: '2026-09-07', place: { id: 'n1', name: 'Nucleus A' },
      tutors: [], participantCount: 2, sectionsDone: 2, sectionTotal: 2, lastGatheringOn: '2026-12-08',
      completedOn: null, startedOnPrecision: null, completedOnPrecision: null, participantsCompleted: null, participantsOnLastBook: null,
    },
  };

  test('a summary counts participants, names those not held, and gives the last gathering', async () => {
    request.mockResolvedValue({ myStudyCircles: [circle] });
    const [summary] = await api.getMyCircles();
    expect(summary.participantCount).toBe(2);
    expect(summary.unheld.map(m => m.attendeeKey)).toEqual(['g']);
    expect(summary.lastGathering).toEqual({ date: '2026-12-08', sections: [s(1, 2)] });
  });

  test('an ended circle a past tutor opens (#101, cn #701): what was studied and the notes, without the gatherings', async () => {
    request.mockResolvedValue({ studyCircle: {
      ...circle, completed: true, canRecord: false, canAddNote: false, rosterOthers: 0, gatherings: [], studiedSectionIds: ['s1-1'],
      gatheringNotes: [{ gatheringId: null, date: '2026-12-01', note: 'Good' }, { gatheringId: 'g9', date: '2026-11-24', note: 'Fine' }],
    } });
    const c = await api.getCircle('c');
    expect([c.completed, c.gatherings, c.studiedSectionIds]).toEqual([true, [], ['s1-1']]);
    expect(c.gatheringNotes).toEqual([{ gatheringId: null, date: '2026-12-01', note: 'Good' }, { gatheringId: 'g9', date: '2026-11-24', note: 'Fine' }]);
    expect(request.mock.calls[0][0]).toContain('completed suspended unitNumber');
    expect(request.mock.calls[0][0]).toContain('studiedSectionIds gatheringNotes { gatheringId date note }');
  });

  test('an ended circle (cn #704, #103): its facts as its row has them, and each participant\'s mark', async () => {
    request.mockResolvedValue({ studyCircle: {
      ...circle, completed: true,
      summary: { ...circle.summary, completed: true, completedOn: '2026-11-30', completedOnPrecision: 'MONTH', participantsCompleted: 1, participantsOnLastBook: 2 },
      roster: [{ ...member('t', 't', 'facilitator'), completed: null }, { ...member('a', 'a'), completed: true }, { ...member('b', 'b'), completed: false }],
    } });
    const c = await api.getCircle('c');
    expect(c.summary).toMatchObject({ place: 'Nucleus A', startedOn: '2026-09-07', completedOn: '2026-11-30', completedOnPrecision: 'MONTH', participantsCompleted: 1, participantsOnLastBook: 2 });
    expect(c.roster.map(m => m.completed)).toEqual([null, true, false]);
    expect(request.mock.calls[0][0]).toContain('summary { id title completed suspended');
    expect(request.mock.calls[0][0]).toContain('participantsCompleted participantsOnLastBook } roster {');
    expect(request.mock.calls[0][0]).toContain('studiedCount completed }');
  });

  test('my circle (cn #704, #103): the caller\'s own dates, and each one\'s mark', async () => {
    request.mockResolvedValue({ myCircle: {
      summary: { ...circle.summary, completed: true }, role: 'participant', current: false, joinedOn: '2026-10-01', joinedHow: 'SRP_READ', leftOn: null, leftHow: null,
      rosterOthers: 0, roster: [{ displayName: 'You', role: 'participant', isYou: true, inSrp: true, completed: true }, { displayName: 'Tia', role: 'facilitator', isYou: false, inSrp: true, completed: null }],
      gatherings: [],
    } });
    const c = await api.getMyCircle('c');
    expect(c.summary).toMatchObject({ joinedOn: '2026-10-01', joinedHow: 'SRP_READ', leftOn: null, leftHow: null, completed: true });
    expect(c.roster.map(p => [p.role, p.completed])).toEqual([['participant', true], ['tutor', null]]);
    expect(request.mock.calls[0][0]).toContain('role current joinedOn joinedHow leftOn leftHow');
    expect(request.mock.calls[0][0]).toContain('roster { displayName role isYou inSrp completed }');
  });

  test('a suspended circle reads as suspended (#103, cn #703)', async () => {
    request.mockResolvedValue({ studyCircle: { ...circle, completed: true, suspended: true } });
    expect((await api.getCircle('c')).suspended).toBe(true);
  });

  test('a facilitator is a tutor, and the sections studied are cluster-notebook\'s', async () => {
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
    expect(await api.getCircle('c')).toMatchObject({ canChangePeople: false, editOffered: false });
    // An edit (#130): the page reads the activity for its controls.
    for (const kind of ['ENDED_ADD', 'ENDED_REMOVE', 'ENDED_CURRENT', 'ACTIVITY_DATES']) {
      request.mockResolvedValue({ studyCircle: { ...circle, canRecord: true, canAddNote: true, rosterOthers: 0, changeKinds: [kind] } });
      expect(await api.getCircle('c')).toMatchObject({ canChangePeople: false, editOffered: true });
    }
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
    ['getMySrpCheck for a person', () => api.getMySrpCheck('x'), { participantProgress: null }],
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
      circles: [], unmatchedRecords: [],
      books: [{ book, records: [], sections: [
        { studied: true, fromRecords: false, facilitated: true, facilitatedFromRecords: false, section: s(1, 1),
          occasions: [{ date: '2026-12-01', role: 'facilitator', circleId: 'other', circleTitle: 'Another circle', tutors: [], gatheringId: null, note: null }], records: [] },
        { studied: false, fromRecords: false, facilitated: false, facilitatedFromRecords: false, section: s(1, 2), occasions: [], records: [] },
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
  // Their study as My study's (#87): tutored per section, and the ✎ from a note about them there.
  expect(p.study.books[0].sections.map(x => [x.id, x.studied, x.facilitated, x.occasions.map(o => o.role)])).toEqual([['s1-1', true, true, ['tutor']], ['s1-2', false, false, []]]);
  expect(p.study.notes).toEqual([{ sectionId: 's1-1', text: 'x', updatedAt: '2026-12-01T20:00:00Z' }]);
  expect(p.contact?.phones).toEqual(['555-0100']);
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
    id: 'c', title: 'Riverside', completed: false, unitNumber: null, book, place: { id: 'p1', name: 'Nucleus A' }, startedOn: '2026-09-07',
    tutors: [{ id: 't', name: 'Tia', accountState: 'HAS_ACCOUNT' }, { id: null, name: 'Pat', accountState: 'NO_ACCOUNT' }],
    participantCount: 4, sectionsDone: 3, sectionTotal: 33, lastGatheringOn: '2026-12-08',
  };

  test('circles: place by name, tutors with their account state', async () => {
    request.mockResolvedValue({ studyCircles: [overview] });
    const [c] = await api.getAreaCircles(true);
    expect(request.mock.calls[0][1]).toEqual({ includeCompleted: true, tutorId: null });
    expect(c).toMatchObject({ place: 'Nucleus A', placeId: 'p1', startedOn: '2026-09-07' });
    expect(c.tutors).toEqual([
      { individualId: 't', displayName: 'Tia', account: 'hasAccount' },
      { individualId: null, displayName: 'Pat', account: 'none' },
    ]);
    expect(c).toMatchObject({ participantCount: 4, sectionsDone: 3, sectionTotal: 33, lastGatheringOn: '2026-12-08' });
  });

  test('a suspended circle in the lists (#103, cn #703)', async () => {
    request.mockResolvedValue({ studyCircles: [{ ...overview, completed: true, suspended: true }, { ...overview, id: 'd', suspended: false }] });
    expect((await api.getAreaCircles(true)).map(c => c.suspended)).toEqual([true, false]);
    expect(request.mock.calls[0][0]).toMatch(/id title completed suspended unitNumber/);
  });

  test("a tutor's circles: open and completed, for that tutor", async () => {
    request.mockResolvedValue({ studyCircles: [] });
    await api.getTutorCircles('t');
    expect(request.mock.calls[0][1]).toEqual({ includeCompleted: true, tutorId: 't' });
  });

  test('tutors: counts, last gathering, and an invitation; an unknown state shows no icon', async () => {
    request.mockResolvedValue({ studyTutors: [
      { id: 't', name: 'Tia', accountState: 'INVITED', openCircles: 2, completedCircles: 1, suspendedCircles: 1, lastGatheringOn: null },
      { id: 'u', name: 'Uma', accountState: 'SOMETHING_NEW', openCircles: 0, completedCircles: 0, suspendedCircles: 0, lastGatheringOn: null },
    ] });
    expect(await api.getStudyTutors()).toEqual([
      { individualId: 't', displayName: 'Tia', account: 'invited', openCircles: 2, completedCircles: 1, suspendedCircles: 1, lastGatheringOn: null },
      { individualId: 'u', displayName: 'Uma', account: 'none', openCircles: 0, completedCircles: 0, suspendedCircles: 0, lastGatheringOn: null },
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
    request.mockResolvedValue({ circleCreatePlaces: [{ id: 'n1', name: 'North', kind: 'NUCLEUS' }, { id: 'l1', name: 'Hill', kind: 'LOCALITY' }], circleCreateAreas: [], myCircleCreates: [change()] });
    const starts = await api.getCircleStarts();
    expect(starts.places.map(p => p.kind)).toEqual(['nucleus', 'locality']);
    expect(starts.areas).toEqual([]);
    expect(starts.creates).toHaveLength(1);
  });

  test('Areas (#68) lead to places of circleCreatePlaces: nuclei, then a locality or localities; an Area left with none is left out', async () => {
    const place = (id: string, kind: string) => ({ id, name: id, kind, locationId: null, clusterName: 'C' });
    const areaPlaces = (nuclei: string[], locality: string | null, localities: string[] | null) =>
      ({ nuclei: nuclei.map(id => ({ id })), locality: locality && { id: locality }, localities: localities && localities.map(id => ({ id })) });
    request.mockResolvedValue({
      circleCreatePlaces: [place('n1', 'NUCLEUS'), place('n2', 'NUCLEUS'), place('l1', 'LOCALITY'), place('l2', 'LOCALITY')],
      circleCreateAreas: [
        { id: 'a1', name: 'Valley', kind: 'AREA', areaPlaces: areaPlaces(['n2', 'gone'], 'l1', null) },
        { id: 'a2', name: 'Whole cluster', kind: 'AREA', areaPlaces: areaPlaces(['n1'], null, ['l1', 'l2']) },
        { id: 'a3', name: 'Nowhere', kind: 'AREA', areaPlaces: areaPlaces(['gone'], null, null) },
      ],
      myCircleCreates: [],
    });
    const { areas } = await api.getCircleStarts();
    expect(areas.map(a => [a.id, a.name, a.places.map(p => p.id)])).toEqual([['a1', 'Valley', ['n2', 'l1']], ['a2', 'Whole cluster', ['n1', 'l1', 'l2']]]);
    expect(areas[0].places[1]).toMatchObject({ kind: 'locality', clusterName: 'C' });
    expect(request.mock.calls[0][0]).toMatch(/circleCreateAreas \{ id name areaPlaces/);
  });

  test('a new circle goes to a nucleus by nucleusId, and anywhere else by placeId', async () => {
    request.mockResolvedValue({ createActivity: { id: 'ch9' } });
    const input = { startDate: '2027-01-10', studyItem: 'Book 2', facilitators: ['t'], participants: ['a', 'b'] };
    expect(await api.startCircle({ ...input, place: { id: 'n1', kind: 'nucleus', clusterName: null } })).toEqual({ id: 'ch9' });
    expect(request.mock.calls[0][1]).toEqual({ ...input, nucleusId: 'n1' });
    await api.startCircle({ ...input, place: { id: 'l1', kind: 'locality', clusterName: null } });
    expect(request.mock.calls[1][1]).toEqual({ ...input, placeId: 'l1' });
  });

  test('the books leave out any with no name', async () => {
    request.mockResolvedValue({ studyItems: [
      { name: 'Book 1', shortName: '1', title: 'Reflections', sequence: 1 }, { name: null, shortName: 'x', title: null, sequence: null },
    ] });
    expect(await api.getStudyItems()).toEqual([{ name: 'Book 1', shortName: '1', title: 'Reflections', sequence: 1 }]);
  });

  test('a found person has a name, their place and age group, asked as the circle screens\' search', async () => {
    request.mockResolvedValue({ individuals: [
      { id: 'p1', firstName: 'Ana', familyName: 'Example', nickname: null, ageCategory: 'JUNIOR_YOUTH', inSrp: true, place: { name: 'North', homeNucleus: 'North' } },
      { id: 'p2', firstName: null, familyName: null, nickname: 'Bo', ageCategory: 'ELDER', inSrp: false, place: null },
    ] });
    expect(await api.searchPeople('l1', 'a', 21)).toEqual([
      { id: 'p1', name: 'Ana Example', place: 'North', homeNucleus: 'North', inSrp: true, ageCategory: 'JUNIOR_YOUTH' },
      { id: 'p2', name: 'Bo', place: '', homeNucleus: null, inSrp: false, ageCategory: null },
    ]);
    expect(request.mock.calls[0][1]).toEqual({ placeId: 'l1', search: 'a', limit: 21 });
    // The circle screens' search: without forCircle, cluster-notebook gives no age group (#639).
    expect(request.mock.calls[0][0]).toMatch(/individuals\(placeId: \$placeId, search: \$search, limit: \$limit, forCircle: true\)/);
  });
});

describe("a circle's people (#42 step 2)", () => {
  const roster = (people: Record<string, unknown>[] = []) => ({ people, others: 0, outsideRegion: 0, total: people.length });
  const activity = (over: Record<string, unknown> = {}) => ({
    id: 'c', title: 'Riverside', changeKinds: ['ADD_PERSON', 'REMOVE_PERSON'], facilitators: roster([{ individualId: 't', firstName: 'Sam' }]),
    participants: roster(), pendingChanges: [], completed: false, canAddPeopleNotInSrp: true, canDelete: false, deleteImpact: null,
    currentStudyItem: { name: 'Book 1', startDate: '2026-10-01', facilitators: roster(), participants: roster() }, completedStudyItems: [], ...over,
  });

  test('its rosters come as cluster-notebook sends them; "+ Add" with ADD_PERSON', async () => {
    request.mockResolvedValue({ activity: activity() });
    const c = await api.getCircleRosters('c');
    expect(c).toMatchObject({ id: 'c', title: 'Riverside', canAdd: true, changes: [] });
    expect(c.tutors.people[0]).toMatchObject({ individualId: 't', firstName: 'Sam' });
    expect(request.mock.calls[0][1]).toEqual({ id: 'c' });
    request.mockResolvedValue({ activity: activity({ changeKinds: ['REMOVE_PERSON'] }) });
    expect((await api.getCircleRosters('c')).canAdd).toBe(false);
  });

  test("its changes: open ones wait, refused and failed ones stay to dismiss, done and cancelled ones don't show", async () => {
    const change = (id: string, status: string, code: string | null = null, kind = 'ADD_PERSON') => ({
      id, kind, status, code, summary: `Add ${id}`, requestedAt: `2026-12-29T10:00:0${id.charCodeAt(0) % 10}Z`, endDate: null, item: null, next: null,
      people: [{ individualId: `p-${id}`, name: `P ${id}`, role: 'PARTICIPANT', completed: null, continues: null, keptHere: false }],
    });
    request.mockResolvedValue({ activity: activity({ pendingChanges: [
      change('a', 'PENDING'), change('b', 'SENDING'), change('c', 'REFUSED'), change('d', 'FAILED'), change('e', 'FAILED', 'OUTCOME_UNKNOWN'),
      change('f', 'DONE', 'KEPT_HERE'), change('g', 'CANCELLED'), change('h', 'PENDING', null, 'SUSPEND'),
    ] }) });
    const rosters = await api.getCircleRosters('c');
    // A waiting add or removal is drawn on the roster (#122), so only an ending still waiting is listed with the rest.
    expect(rosters.changes.map(c => [c.id, c.status])).toEqual([['c', 'refused'], ['d', 'failed'], ['e', 'unknown'], ['h', 'waiting']]);
    // Each as activity-ui draws it, without what only the rows read.
    expect(rosters.waiting.slice(0, 2)).toEqual([
      { id: 'a', kind: 'ADD_PERSON', status: 'PENDING', requestedAt: '2026-12-29T10:00:07Z', endDate: null, item: null, next: null,
        people: [{ individualId: 'p-a', name: 'P a', role: 'PARTICIPANT', completed: null, continues: null }] },
      expect.objectContaining({ id: 'b', status: 'SENDING' }),
    ]);
    expect(request.mock.calls[0][0]).toContain('requestedAt startDate endDate people { individualId name role completed continues keptHere current coFacilitator leaves }');
    expect(request.mock.calls[0][0]).toContain('items { name startDate completed }');
  });

  test("an ended circle's edits (#130): its dates and Current marks read; waiting edits drawn, not listed; refused ones listed", async () => {
    const edit = (id: string, kind: string, status = 'PENDING') => ({
      id, kind, status, code: null, summary: kind, requestedAt: '2026-12-29T10:00:00Z', startDate: kind === 'ACTIVITY_DATES' ? '2026-01-02' : null, endDate: null,
      item: null, next: null, items: [], people: [{ individualId: 't', name: 'Sam', role: 'FACILITATOR', completed: null, continues: null, keptHere: false, current: false, coFacilitator: null, leaves: false }],
    });
    request.mockResolvedValue({ activity: activity({
      completed: true, startDate: '2026-01-01', endDate: '2026-06-01', endDatePrecision: 'MONTH', facilitators: roster([{ individualId: 't', firstName: 'Sam', canMarkCurrent: true }]),
      pendingChanges: [edit('a', 'ENDED_ADD'), edit('b', 'ENDED_REMOVE'), edit('c', 'ENDED_CURRENT'), edit('d', 'ACTIVITY_DATES'), edit('e', 'ENDED_CURRENT', 'REFUSED')],
    }) });
    const r = await api.getCircleRosters('c');
    // How precise SRP holds each (cn #785): not given is to the day.
    expect(r).toMatchObject({ completed: true, startDate: '2026-01-01', endDate: '2026-06-01', startDatePrecision: null, endDatePrecision: 'MONTH' });
    expect(r.tutors.people[0].canMarkCurrent).toBe(true);
    expect(r.changes.map(c => c.id)).toEqual(['e']);
    expect(r.waiting.find(c => c.id === 'c')).toMatchObject({ kind: 'ENDED_CURRENT', people: [{ individualId: 't', current: false, leaves: false }] });
    expect(r.waiting.find(c => c.id === 'd')).toMatchObject({ startDate: '2026-01-02', items: [] });
  });

  test('each edit is its own mutation, a tutor never Co- and no items named (#130)', async () => {
    request.mockResolvedValue({ addToEndedActivity: { id: '1' }, removeFromEndedActivity: { id: '2' }, setEndedActivityCurrent: { id: '3' }, setActivityDates: { id: '4' } });
    const who = { circleId: 'c', individualId: 'p', role: 'PARTICIPANT' as const };
    expect(await api.editCircle({ action: 'endedAdd', ...who, completed: false })).toEqual({ id: '1' });
    expect(await api.editCircle({ action: 'endedRemove', ...who })).toEqual({ id: '2' });
    expect(await api.editCircle({ action: 'endedCurrent', ...who, role: 'FACILITATOR', current: false })).toEqual({ id: '3' });
    expect(await api.editCircle({ action: 'dates', circleId: 'c', startDate: '2026-01-02', endDate: null })).toEqual({ id: '4' });
    expect(request.mock.calls.map(call => [/mutation (\w+)/.exec(call[0])![1], call[1]])).toEqual([
      ['AddToEndedCircle', { activityId: 'c', individualId: 'p', role: 'PARTICIPANT', completed: false }],
      ['RemoveFromEndedCircle', { activityId: 'c', individualId: 'p', role: 'PARTICIPANT' }],
      ['SetEndedCircleCurrent', { activityId: 'c', individualId: 'p', role: 'FACILITATOR', current: false }],
      ['SetCircleDates', { activityId: 'c', startDate: '2026-01-02', endDate: null }],
    ]);
    expect(request.mock.calls[0][0]).not.toMatch(/coFacilitator|items/);
  });

  test('what the ending screens read: its book in progress, changeKinds and pending changes by kind (#60)', async () => {
    request.mockResolvedValue({ activity: activity({
      changeKinds: ['COMPLETE', 'SUSPEND'], pendingChanges: [{ id: 'x', kind: 'COMPLETE', status: 'PENDING', code: null, summary: 'Complete', people: [] }],
    }) });
    expect((await api.getCircleRosters('c')).ending).toEqual({
      id: 'c', activityType: 'sc', completed: false, canAddPeopleNotInSrp: true, participants: { others: 0 },
      currentStudyItem: { name: 'Book 1', startDate: '2026-10-01', facilitators: roster(), participants: roster() }, completedStudyItems: [],
      changeKinds: ['COMPLETE', 'SUSPEND'], pendingChanges: [{ kind: 'COMPLETE', status: 'PENDING' }],
    });
  });

  test('completing sends who completed it and who took part unrecorded, no next item; suspending, the date only', async () => {
    request.mockResolvedValue({ completeStudyItem: { id: 'ch1' }, suspendActivity: { id: 'ch2' } });
    const marks = [{ individualId: 'a', completed: true }], addedBefore = [{ individualId: 'b', role: 'PARTICIPANT' as const }];
    expect(await api.endCircle({ action: 'complete', circleId: 'c', endDate: '2026-12-20', marks, addedBefore })).toEqual({ id: 'ch1' });
    expect(await api.endCircle({ action: 'suspend', circleId: 'c', endDate: '2026-12-21' })).toEqual({ id: 'ch2' });
    expect(request.mock.calls.map(call => [/mutation (\w+)/.exec(call[0])![1], call[1]])).toEqual([
      ['CompleteCircle', { activityId: 'c', endDate: '2026-12-20', marks, addedBefore }],
      ['SuspendCircle', { activityId: 'c', endDate: '2026-12-21' }],
    ]);
    expect(request.mock.calls[0][0]).not.toMatch(/next/);
  });

  test('an ending\'s row names whom it keeps here only, those the caller can see (cn #647); other changes name no one', async () => {
    const people = [{ name: 'Ana', keptHere: false }, { name: 'Nia', keptHere: true }, { name: null, keptHere: true }];
    request.mockResolvedValue({ activity: activity({ pendingChanges: [
      { id: 'e', kind: 'COMPLETE', status: 'REFUSED', code: 'SRP_REFUSED', summary: 'Complete', people },
      { id: 'a', kind: 'ADD_PERSON', status: 'REFUSED', code: null, summary: 'Add Nia', people },
    ].map(c => ({ ...c, requestedAt: '2026-12-29T10:00:00Z', endDate: null, item: null, next: null })) }) });
    expect((await api.getCircleRosters('c')).changes).toEqual([
      { id: 'e', status: 'refused', summary: 'Complete', keptHere: ['Nia'] },
      { id: 'a', status: 'refused', summary: 'Add Nia' },
    ]);
  });

  test('who may delete it, and what goes with it, as cluster-notebook gives it for activity-ui to count (#124, cn #762)', async () => {
    request.mockResolvedValue({ activity: activity({ canDelete: true, deleteImpact: { gatherings: 4, gatheringNotes: 2, tutorNotes: null } }) });
    expect(await api.getCircleRosters('c')).toMatchObject({ canDelete: true, deleteImpact: { gatherings: 4, gatheringNotes: 2, tutorNotes: null } });
    expect(request.mock.calls[0][0]).toContain('canDelete deleteImpact { gatherings gatheringNotes tutorNotes }');
    request.mockResolvedValue({ activity: activity() });
    expect(await api.getCircleRosters('c')).toMatchObject({ canDelete: false, deleteImpact: null });
  });

  test('deleting: done at once when SRP did not have it (DELETED_HERE), else waiting', async () => {
    request.mockResolvedValue({ deleteActivity: { id: 'd1', status: 'DONE', code: 'DELETED_HERE' } });
    expect(await api.deleteCircle('c')).toEqual({ id: 'd1', done: true });
    expect(request.mock.calls[0][1]).toEqual({ activityId: 'c' });
    request.mockResolvedValue({ deleteActivity: { id: 'd2', status: 'PENDING', code: null } });
    expect(await api.deleteCircle('c')).toEqual({ id: 'd2', done: false });
  });

  test('a completed circle, or one they no longer tutor, is not found', async () => {
    request.mockResolvedValue({ activity: null });
    await expect(api.getCircleRosters('c')).rejects.toBeInstanceOf(NotFoundError);
  });

  test('adding and taking off send the circle, the person and the role', async () => {
    request.mockResolvedValue({ addActivityPerson: { id: 'ch1' }, removeActivityPerson: { id: 'ch2' } });
    expect(await api.changeCirclePerson({ action: 'add', circleId: 'c', individualId: 'p', role: 'PARTICIPANT' })).toEqual({ id: 'ch1' });
    expect(await api.changeCirclePerson({ action: 'remove', circleId: 'c', individualId: 't', role: 'FACILITATOR' })).toEqual({ id: 'ch2' });
    expect(request.mock.calls.map(call => [/mutation (\w+)/.exec(call[0])![1], call[1]])).toEqual([
      ['AddCirclePerson', { activityId: 'c', individualId: 'p', role: 'PARTICIPANT' }],
      ['RemoveCirclePerson', { activityId: 'c', individualId: 't', role: 'FACILITATOR' }],
    ]);
  });

  test('Add person: the form for a cluster, and a create at a place with no note (a tutor\'s, cluster-notebook #625)', async () => {
    request.mockResolvedValue({ newPersonTemplate: { addsAsTutor: true }, createPerson: { individual: { id: 'p9' } } });
    expect(await api.newPersonTemplate('Example Cluster')).toEqual({ addsAsTutor: true });
    expect(await api.createPerson({ cluster: 'Example Cluster', patch: { firstName: 'Rae' }, moveTo: 'set-n1' })).toEqual({ individual: { id: 'p9' } });
    expect(request.mock.calls.map(call => [/(?:query|mutation) (\w+)/.exec(call[0])![1], call[1]])).toEqual([
      ['NewPersonTemplate', { cluster: 'Example Cluster' }],
      ['CreatePerson', { cluster: 'Example Cluster', patch: { firstName: 'Rae' }, moveTo: 'set-n1' }],
    ]);
    expect(request.mock.calls[1][0]).not.toMatch(/note/);
  });
});

describe('my study with SRP\'s records (#72)', () => {
  const summary = (over: Record<string, unknown> = {}) => ({
    id: 'c', title: 'Linden', completed: true, unitNumber: null, book: { key: '1', number: 1, title: 'Reflections' }, startedOn: '2025-02-02',
    place: { id: 'n', name: 'Nucleus A' }, tutors: [], participantCount: 3, sectionsDone: 0, sectionTotal: 4, lastGatheringOn: null,
    completedOn: '2025-05-18', participantsCompleted: 2, participantsOnLastBook: 3, ...over,
  });
  const section = (id: string, unitNumber: number, fromRecords: boolean, records: unknown[] = []) =>
    ({ studied: fromRecords, fromRecords, section: { id, unitNumber, unitTitle: null, number: 1, retired: false }, occasions: [], records });
  // What each counts, as cluster-notebook gives it (cn #711): a completed one its unit (or book); else none.
  const UNITS: Record<string, number> = { s1: 1, s2: 2, s3: 3, s4: 1 };
  const counts = (unitNumber: number | null) => Object.keys(UNITS).filter(id => unitNumber === null || UNITS[id] === unitNumber);
  const record = (title: string | null, completed: boolean, unitNumber: number | null, endedOn: string | null = null) =>
    ({ circle: title ? { id: `id-${title}`, title } : null, role: 'facilitator', completed, endedOn, endedOnPrecision: title === 'Old' ? 'YEAR' : null, unitNumber, source: title === 'Left' ? 'KEPT_HERE' : 'ROSTER',
      sectionIds: completed ? counts(unitNumber) : [] });

  test('a completed circle\'s counts, and each records-only section names the latest completed book covering its unit, one with a circle first', async () => {
    request.mockResolvedValue({ mySectionNotes: [], myStudy: {
      circles: [{ circle: summary({ completedOnPrecision: 'MONTH' }), role: 'facilitator', current: false, joinedOn: '2026-09-05', joinedHow: 'SRP_READ', leftOn: null, leftHow: null }],
      books: [{
        book: { key: '1', number: 1, title: 'Reflections' },
        sections: [section('s1', 1, true), section('s2', 2, true), section('s3', 3, true), section('s4', 1, false)],
        records: [record('Old', true, null, '2020-01-01'), record('Unit 2', true, 2, '2025-05-18'), record('Left', false, null), record(null, true, 3),
          { ...record(null, true, null, '2023-06-01'), source: 'SRP_ACTIVITY', studyItem: 'Book 1', localityName: 'Riverbend', endedOnPrecision: 'MONTH' }],
      }],
      unmatchedRecords: [{ ...record(null, false, null), source: 'SRP_BOOK', studyItem: 'Book 7 (pilot)', localityName: null, status: 'IN_PROGRESS' }],
    } });
    const study = await api.getMyStudy();
    // Their own period on the roster (cn #693, #92), as given; leftOn null while not recorded.
    expect(study.circles[0]).toMatchObject({ joinedOn: '2026-09-05', joinedHow: 'SRP_READ', leftOn: null, leftHow: null });
    expect(request.mock.calls[0][0]).toContain('circles { circle {');
    expect(request.mock.calls[0][0]).toMatch(/role current joinedOn joinedHow leftOn leftHow \}/);
    expect(study.circles[0]).toMatchObject({
      role: 'tutor', completed: true, participantsCompleted: 2, participantsOnLastBook: 3, startedOnPrecision: null, completedOnPrecision: 'MONTH',
    });
    expect(study.books[0].sections.map(s => [s.id, s.fromRecords])).toEqual([['s1', true], ['s2', true], ['s3', true], ['s4', false]]);
    expect(request.mock.calls[0][0]).toMatch(/completedOn startedOnPrecision completedOnPrecision participantsCompleted participantsOnLastBook/);
    expect(study.books[0].records.map(r => [r.circleId, r.completed, r.source, r.unitNumber])).toEqual([
      ['id-Old', true, 'roster', null], ['id-Unit 2', true, 'roster', 2], ['id-Left', false, 'keptHere', null], [null, true, 'roster', 3],
      [null, true, 'srpActivity', null],
    ]);
    // Their own SRP record (Q35 C): SRP's name and locality; what matches no book, apart.
    expect(study.books[0].records[4]).toMatchObject({ studyItem: 'Book 1', localityName: 'Riverbend', endedOn: '2023-06-01', endedOnPrecision: 'MONTH' });
    expect(study.unmatched).toEqual([expect.objectContaining({ source: 'srpBook', studyItem: 'Book 7 (pilot)', completed: false, circleId: null, status: 'IN_PROGRESS' })]);
    // Left out (other records, or read before SRP gave it): null.
    expect(study.books[0].records[4].status).toBeNull();
    expect(request.mock.calls[0][0]).toMatch(/unmatchedRecords \{ circle \{ id title \} role completed endedOn endedOnPrecision source unitNumber studyItem localityName status sectionIds \}/);
    expect(request.mock.calls[0][0]).toMatch(/records \{ circle \{ id title \} role completed endedOn endedOnPrecision source unitNumber studyItem localityName status sectionIds \}/);
  });

  test('each section carries every record cluster-notebook says counts it, in its order (#111, cn #715)', async () => {
    const unfinished = { ...record('Maple', false, null, '2026-04-12'), sectionIds: ['s1'] };
    const old = { ...record(null, true, null, '2020-01-01'), source: 'SRP_ACTIVITY', sectionIds: ['s1'] };
    request.mockResolvedValue({ mySectionNotes: [], myStudy: {
      circles: [], unmatchedRecords: [],
      books: [{ book: { key: '1', number: 1, title: 'Reflections' }, sections: [section('s1', 1, true, [unfinished, old]), section('s2', 1, false)], records: [unfinished, old] }],
    } });
    const study = await api.getMyStudy();
    expect(study.books[0].sections[0].records.map(r => [r.circleTitle, r.endedOn, r.completed, r.source])).toEqual([
      ['Maple', '2026-04-12', false, 'roster'], [null, '2020-01-01', true, 'srpActivity'],
    ]);
    expect(study.books[0].sections[1].records).toEqual([]);
    expect(request.mock.calls[0][0]).toMatch(/occasions \{ [^}]* \}\s+records \{ circle \{ id title \} role completed/);
  });
});
