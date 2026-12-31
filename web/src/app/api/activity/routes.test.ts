import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { signedIn } = vi.hoisted(() => ({ signedIn: { value: true } }));
vi.mock('@/lib/session', () => ({ isSignedIn: async () => signedIn.value }));

import { GET as people, POST as addPerson } from './people/route';
import { GET as personTemplate } from './person-template/route';
import { GET as createPlaces } from './create-places/route';
import { POST as change } from './changes/route';
import { POST as deleteRoute } from './delete/route';
import { GET as studyItems } from './study-items/route';
import { getCircleRosters, getCircleStarts } from '@/lib/clusterNotebook';
import { SENDING_AFTER_MS } from '@/lib/clusterNotebook/madeUp';

// The activity routes on made-up data: cluster-notebook's answers decide, the routes pass them on (#42).

const HILLTOP = 'made-up-place-hilltop';
const NUCLEUS_A = 'made-up-place-nucleus-a';
const get = (url: string) => new Request(`http://localhost${url}`);
const JSON_FROM_HERE = { 'Content-Type': 'application/json', Origin: 'http://localhost' };
const post = (body: unknown, headers: Record<string, string> = JSON_FROM_HERE) =>
  new Request('http://localhost/api/activity/changes', { method: 'POST', body: JSON.stringify(body), headers });
const create = (more: Record<string, unknown> = {}) => ({
  place: HILLTOP, action: 'create', activityType: 'sc', startDate: '2027-01-10', studyItem: 'Book 2', facilitators: [], participants: ['made-up-ana'], ...more,
});
const read = async (res: Response) => [res.status, await res.json()];
const CLUSTER = 'Made-up Cluster';
const HILLTOP_LOCATION = HILLTOP;
const NUCLEUS_A_LOCATION = 'made-up-setting-nucleus-a';
const newPerson = (more: Record<string, unknown> = {}, headers: Record<string, string> = JSON_FROM_HERE) => new Request('http://localhost/api/activity/people', {
  method: 'POST', headers, body: JSON.stringify({ cluster: CLUSTER, patch: { firstName: 'Rae', familyName: 'Example', phones: [] }, place: NUCLEUS_A_LOCATION, ...more }),
});

beforeEach(() => {
  vi.stubEnv('MADE_UP_DATA', '1');
  vi.stubEnv('MADE_UP_VIEWER', 'tutor');
  signedIn.value = true;
});
afterEach(() => { vi.unstubAllEnvs(); });

describe('the activity routes', () => {
  test('signed out, each answers 401 without asking cluster-notebook', async () => {
    signedIn.value = false;
    expect(await read(await studyItems(get('/api/activity/study-items?type=sc')))).toEqual([401, { problem: 'signedOut' }]);
    expect(await read(await people(get(`/api/activity/people?place=${HILLTOP}&q=ana`)))).toEqual([401, { problem: 'signedOut' }]);
    expect(await read(await change(post(create())))).toEqual([401, { problem: 'signedOut' }]);
  });

  test('the books of a study circle; no other activity type starts here', async () => {
    const [status, body] = await read(await studyItems(get('/api/activity/study-items?type=sc')));
    expect(status).toBe(200);
    expect(body.items[0]).toEqual({ name: 'Book 1', shortName: '1', title: 'Reflections on the Life of the Spirit', sequence: 1 });
    expect((await studyItems(get('/api/activity/study-items?type=cc'))).status).toBe(400);
  });

  test('a tutor finds the people of the cluster, with place and age group; anyone else finds no one', async () => {
    const [status, body] = await read(await people(get(`/api/activity/people?place=${HILLTOP}&q=ben%20sample`)));
    expect(status).toBe(200);
    expect(body.people).toEqual([
      { id: 'made-up-ben', name: 'Ben Sample', place: 'Nucleus A', homeNucleus: 'Nucleus A', inSrp: true, ageCategory: 'YOUTH' },
      { id: 'made-up-ben-2', name: 'Ben Sample', place: 'Hilltop', homeNucleus: null, inSrp: false, ageCategory: 'ADULT' },
    ]);
    vi.stubEnv('MADE_UP_VIEWER', 'accompanier');
    expect(await read(await people(get(`/api/activity/people?place=${HILLTOP}&q=ben`)))).toEqual([200, { people: [] }]);
  });

  test('a search needs a place and some words, and asks for at most 21', async () => {
    expect((await people(get('/api/activity/people?q=ben'))).status).toBe(400);
    expect((await people(get(`/api/activity/people?place=${HILLTOP}&q=%20`))).status).toBe(400);
    expect((await people(get(`/api/activity/people?place=${HILLTOP}&q=ben&limit=22`))).status).toBe(400);
    expect((await people(get(`/api/activity/people?place=${HILLTOP}&q=${'a'.repeat(101)}`))).status).toBe(400);
  });

  test('a tutor starts a study circle at a create place; it waits for SRP on the card', async () => {
    const [status, body] = await read(await change(post(create({ place: NUCLEUS_A, studyItem: 'Book 7' }))));
    expect(status).toBe(200);
    const made = (await getCircleStarts()).creates.find(c => c.id === body.change.id);
    expect(made).toMatchObject({ status: 'waiting', book: 'Book 7', startDate: '2027-01-10', participantCount: 1, tutorFirstNames: ['Sam'] });
  });

  test('cluster-notebook refuses anyone it gives no create places, and a place not among them', async () => {
    expect(await read(await change(post(create({ place: 'made-up-place-elsewhere' }))))).toEqual([403, { problem: 'forbidden' }]);
    vi.stubEnv('MADE_UP_VIEWER', 'accompanier');
    expect(await read(await change(post(create())))).toEqual([403, { problem: 'forbidden' }]);
  });

  test("a start's own refusals are said in its words", async () => {
    expect(await read(await change(post(create({ studyItem: 'Book 99' }))))).toEqual([422, { problem: 'unknownBook' }]);
    expect(await read(await change(post(create({ startDate: '1999-12-31' }))))).toEqual([422, { problem: 'badStartDate' }]);
  });

  test('only a new study circle, adding or taking off someone, or ending a circle, from a place; anything else is refused unsent', async () => {
    const refused = [
      { action: 'correct', place: HILLTOP, activityId: 'c', studyItem: 'x'.repeat(201), itemStartDate: '2026-01-10', individualId: 'p', completed: true },
      { action: 'suspend', nucleus: 'Nucleus A', activityId: 'c', endDate: '2027-01-10' },
      { action: 'add', nucleus: 'Nucleus A', activityId: 'made-up-riverside', individualId: 'made-up-jo', role: 'PARTICIPANT' },
      { action: 'add', place: HILLTOP, activityId: 'made-up-riverside', individualId: 'x'.repeat(201), role: 'PARTICIPANT' },
      { action: 'add', place: HILLTOP, activityId: 'made-up-riverside', individualId: 'made-up-jo', role: 'TUTOR' },
      create({ activityType: 'jyg' }),
      { ...create(), place: undefined, nucleus: 'Nucleus A' },
      create({ startDate: 'soon' }),
      create({ participants: Array.from({ length: 101 }, (_, i) => `p${i}`) }),
      create({ studyItem: 'x'.repeat(201) }),
      'not json',
    ];
    for (const body of refused) expect((await change(post(body))).status).toBe(400);
    expect((await change(new Request('http://localhost/api/activity/changes', { method: 'POST', body: '{', headers: JSON_FROM_HERE }))).status).toBe(400);
  });

  test("a tutor adds someone to their own open circle and takes someone off; it waits for SRP", async () => {
    const at = { place: NUCLEUS_A, activityId: 'made-up-riverside' };
    const [status, body] = await read(await change(post({ ...at, action: 'add', individualId: 'made-up-jo', role: 'PARTICIPANT' })));
    expect(status).toBe(200);
    expect(await read(await change(post({ ...at, action: 'remove', individualId: 'made-up-ana', role: 'PARTICIPANT' })))).toEqual([200, expect.anything()]);
    // Both drawn on the roster (#122), not listed: the add can still be taken back.
    const { changes, waiting } = await getCircleRosters('made-up-riverside');
    expect(changes.map(c => c.status)).toEqual(['refused']);
    expect(waiting.map(c => [c.kind, c.status, c.people[0].individualId, c.people[0].role])).toEqual([
      ['ADD_PERSON', 'PENDING', 'made-up-jo', 'PARTICIPANT'], ['REMOVE_PERSON', 'PENDING', 'made-up-ana', 'PARTICIPANT'],
    ]);
    expect(waiting[0].id).toBe(body.change.id);
  });

  test("a tutor deletes someone added by mistake from their own open circle (#140); it waits for SRP, drawn on the roster", async () => {
    const at = { place: NUCLEUS_A, activityId: 'made-up-riverside' };
    expect((await getCircleRosters('made-up-riverside')).changeKinds).toContain('DELETE_PERSON');
    expect(await read(await change(post({ ...at, action: 'deletePerson', individualId: 'made-up-eli', role: 'PARTICIPANT' })))).toEqual([200, expect.anything()]);
    const { changes, waiting } = await getCircleRosters('made-up-riverside');
    expect(changes.map(c => c.status)).toEqual(['refused']);
    expect(waiting.map(c => [c.kind, c.people[0].individualId])).toContainEqual(['DELETE_PERSON', 'made-up-eli']);
    expect(await read(await change(post({ ...at, action: 'deletePerson', individualId: 'made-up-nobody', role: 'PARTICIPANT' })))).toEqual([422, { problem: 'notOn' }]);
  });

  test('a waiting add is taken back while PENDING; once SENDING, cluster-notebook refuses it (#122)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const at = { place: NUCLEUS_A, activityId: 'made-up-riverside' };
    const [, first] = await read(await change(post({ ...at, action: 'add', individualId: 'made-up-jo', role: 'PARTICIPANT' })));
    expect(await read(await change(post({ place: NUCLEUS_A, action: 'cancel', changeId: first.change.id })))).toEqual([200, expect.anything()]);
    expect((await getCircleRosters('made-up-riverside')).waiting.some(c => c.id === first.change.id)).toBe(false);
    const [, second] = await read(await change(post({ ...at, action: 'add', individualId: 'made-up-jo', role: 'PARTICIPANT' })));
    vi.setSystemTime(Date.now() + SENDING_AFTER_MS);
    expect((await getCircleRosters('made-up-riverside')).waiting.find(c => c.id === second.change.id)?.status).toBe('SENDING');
    expect(await read(await change(post({ place: NUCLEUS_A, action: 'cancel', changeId: second.change.id })))).toEqual([422, { problem: 'alreadySending' }]);
    vi.useRealTimers();
  });

  test('deleting a circle (#124): one SRP has waits, shown as a change, with no Danger Zone meanwhile; a second ask is refused', async () => {
    vi.stubEnv('MADE_UP_VIEWER', 'both');
    expect((await getCircleRosters('made-up-riverside')).canDelete).toBe(true);
    const del = (activityId: string) => deleteRoute(post({ activityId }));
    expect(await read(await del('made-up-riverside'))).toEqual([200, { change: { id: expect.any(String), done: false } }]);
    const after = await getCircleRosters('made-up-riverside');
    expect(after.canDelete).toBe(false);
    expect(after.waiting.map(c => [c.kind, c.status])).toContainEqual(['DELETE', 'PENDING']);
    expect(after.changes.at(-1)).toMatchObject({ status: 'waiting', summary: 'Delete Riverside Book 1' });
    expect(await read(await del('made-up-riverside'))).toEqual([422, { problem: 'alreadyAsked' }]);
    expect(await read(await del(''))).toEqual([400, expect.anything()]);
    vi.stubEnv('MADE_UP_VIEWER', 'tutor');
    expect(await read(await del('made-up-riverside'))).toEqual([403, { problem: 'forbidden' }]);
  });

  test("cluster-notebook's refusals of a person change: another's or a completed circle, already on, no longer on", async () => {
    const add = (activityId: string, individualId: string) => post({ place: NUCLEUS_A, action: 'add', activityId, individualId, role: 'PARTICIPANT' });
    expect(await read(await change(add('made-up-maple-court', 'made-up-jo')))).toEqual([403, { problem: 'forbidden' }]);
    expect(await read(await change(add('made-up-elm', 'made-up-jo')))).toEqual([403, { problem: 'forbidden' }]);
    expect(await read(await change(add('made-up-riverside', 'made-up-cara')))).toEqual([422, { problem: 'alreadyOn' }]);
    expect(await read(await change(post({ place: NUCLEUS_A, action: 'remove', activityId: 'made-up-riverside', individualId: 'made-up-jo', role: 'PARTICIPANT' }))))
      .toEqual([422, { problem: 'notOn' }]);
    vi.stubEnv('MADE_UP_VIEWER', 'accompanier');
    expect(await read(await change(add('made-up-riverside', 'made-up-jo')))).toEqual([403, { problem: 'forbidden' }]);
  });

  test('a POST is taken only as JSON from this app\'s own origin, so another site or subdomain can\'t send one', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const before = (await getCircleStarts()).creates.length;
    const refused: Record<string, string>[] = [
      {},
      { 'Content-Type': 'application/json' },
      { 'Content-Type': 'text/plain', Origin: 'http://localhost' },
      { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'http://localhost' },
      { 'Content-Type': 'application/json', Origin: 'https://other.example.org' },
      { 'Content-Type': 'application/json', Origin: 'https://localhost' },
      { 'Content-Type': 'application/json', Origin: 'null' },
    ];
    for (const headers of refused) expect(await read(await change(post(create(), headers)))).toEqual([403, { problem: 'forbidden' }]);
    expect((await getCircleStarts()).creates.length).toBe(before);
    // Behind Vercel: the host it was forwarded for, over https; a charset is fine.
    const forwarded = { 'Content-Type': 'application/json; charset=utf-8', Origin: 'https://tutors.example.org', 'X-Forwarded-Host': 'tutors.example.org' };
    expect((await change(post(create(), forwarded))).status).toBe(200);
    expect((await change(post(create(), { ...forwarded, 'X-Forwarded-Host': 'evil.example.org' }))).status).toBe(403);
  });

  test('a tutor gets the person form as theirs (addsAsTutor), in a cluster they tutor in', async () => {
    const [status, body] = await read(await personTemplate(get(`/api/activity/person-template?cluster=${encodeURIComponent(CLUSTER)}`)));
    expect(status).toBe(200);
    expect(body.details).toMatchObject({ addsAsTutor: true, canAddNote: false, individual: { id: '', inSrp: false } });
    expect((await personTemplate(get('/api/activity/person-template?cluster=Elsewhere'))).status).toBe(404);
    expect((await personTemplate(get('/api/activity/person-template'))).status).toBe(400);
    vi.stubEnv('MADE_UP_VIEWER', 'accompanier');
    expect(await read(await personTemplate(get(`/api/activity/person-template?cluster=${encodeURIComponent(CLUSTER)}`)))).toEqual([403, { problem: 'forbidden' }]);
  });

  test('the places a tutor adds at, as the person form reads them, each with where someone is placed', async () => {
    const [status, body] = await read(await createPlaces());
    expect(status).toBe(200);
    expect(body.places).toContainEqual({ id: HILLTOP, name: 'Hilltop', kind: 'LOCALITY', locationId: HILLTOP_LOCATION, clusterName: CLUSTER });
    expect(body.places).toContainEqual({ id: NUCLEUS_A, name: 'Nucleus A', kind: 'NUCLEUS', locationId: NUCLEUS_A_LOCATION, clusterName: CLUSTER });
  });

  test('Add person makes someone at one of the tutor\'s places, kept here only: then found, with the red dot', async () => {
    const [status, body] = await read(await addPerson(newPerson()));
    expect(status).toBe(200);
    expect(body.details).toMatchObject({ firstName: 'Rae', individual: { firstName: 'Rae', familyName: 'Example', inSrp: false, place: { name: 'Nucleus A' } } });
    const found = await read(await people(get(`/api/activity/people?place=${HILLTOP}&q=rae%20example`)));
    expect(found).toEqual([200, { people: [{ id: body.details.individual.id, name: 'Rae Example', place: 'Nucleus A', homeNucleus: 'Nucleus A', inSrp: false, ageCategory: null }] }]);
  });

  test('Add person: cluster-notebook\'s refusal comes back with its words and code, for the form to show by the field', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await read(await addPerson(newPerson({ patch: { firstName: ' ' } }))))
      .toEqual([422, { error: 'A first name is required.', code: 'FIRST_NAME_REQUIRED' }]);
    // Somewhere the tutor doesn't tutor, or no place at all: theirs to refuse.
    expect(await read(await addPerson(newPerson({ place: 'made-up-setting-elsewhere' })))).toEqual([403, { problem: 'forbidden' }]);
    expect(await read(await addPerson(newPerson({ place: null })))).toEqual([403, { problem: 'forbidden' }]);
    // No answer: the form says it couldn't confirm (no code), and the log has the route only, never the person.
    expect(await read(await addPerson(newPerson({ patch: { firstName: 'fail!' } })))).toEqual([502, { problem: 'failed' }]);
    const logged = [...warn.mock.calls, ...error.mock.calls].map(c => c.join(' '));
    expect(logged).toEqual(['createPerson refused (FIRST_NAME_REQUIRED)', 'createPerson failed: Error']);
    expect(logged.join(' ')).not.toMatch(/fail!|Rae|Example|Made-up Cluster/);
  });

  test('Add person takes only the form\'s fields, as JSON from this app\'s own origin', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await addPerson(newPerson({}, { 'Content-Type': 'application/json', Origin: 'https://other.example.org' }))).status).toBe(403);
    expect((await addPerson(newPerson({}, { 'Content-Type': 'text/plain', Origin: 'http://localhost' }))).status).toBe(403);
    expect((await addPerson(newPerson({ patch: { firstName: 'Rae', note: 'x' } }))).status).toBe(400);
    expect((await addPerson(newPerson({ patch: [] }))).status).toBe(400);
    expect((await addPerson(newPerson({ cluster: '' }))).status).toBe(400);
    expect((await addPerson(newPerson({ place: 7 }))).status).toBe(400);
    const broken = new Request('http://localhost/api/activity/people', { method: 'POST', headers: JSON_FROM_HERE, body: '{' });
    expect((await addPerson(broken)).status).toBe(400);
    signedIn.value = false;
    expect(await read(await addPerson(newPerson()))).toEqual([401, { problem: 'signedOut' }]);
  });

  test('a tutor completes or suspends their circle: it waits for SRP, and nothing else ends it meanwhile (#60)', async () => {
    const end = (body: Record<string, unknown>) => change(post({ place: NUCLEUS_A, activityId: 'made-up-oak-hill', endDate: '2026-12-20', ...body }));
    expect((await end({ action: 'complete', marks: [{ individualId: 'made-up-ana', completed: true }], addedBefore: [], next: null })).status).toBe(200);
    expect((await getCircleRosters('made-up-oak-hill')).changes.at(-1)).toMatchObject({ status: 'waiting', summary: expect.stringMatching(/^Complete /) });
    expect(await read(await end({ action: 'suspend' }))).toEqual([422, { problem: 'changePending' }]);
    // A study circle ends with its book: no next item.
    const next = { studyItem: 'Book 2', startDate: '2026-12-21', continuing: [] };
    expect((await end({ action: 'complete', marks: [], addedBefore: [], next })).status).toBe(400);
    expect((await end({ action: 'suspend', endDate: '20-12-2026' })).status).toBe(400);
    expect(await read(await change(post({ place: NUCLEUS_A, action: 'suspend', activityId: 'made-up-maple-court', endDate: '2026-12-20' }))))
      .toEqual([403, { problem: 'forbidden' }]);
  });

  describe("editing a circle (#130): only what cluster-notebook offers; each waits for SRP; refused in activity-ui's words", () => {
    const edit = (activityId: string, body: Record<string, unknown>) => change(post({ place: NUCLEUS_A, activityId, ...body }));
    const who = (individualId: string, role = 'PARTICIPANT') => ({ individualId, role });
    beforeEach(() => { vi.stubEnv('MADE_UP_VIEWER', 'both'); });

    test("a past tutor isn't offered it, so it is refused", async () => {
      vi.stubEnv('MADE_UP_VIEWER', 'tutor');
      expect(await read(await edit('made-up-linden', { action: 'endedRemove', ...who('made-up-ben') }))).toEqual([403, { problem: 'forbidden' }]);
      expect(await read(await edit('made-up-linden', { action: 'dates', startDate: '2025-02-03', endDate: null }))).toEqual([403, { problem: 'forbidden' }]);
    });

    test("as cluster-notebook offers them (#144): an open circle's start date to its own tutor (Q66-4), the Completed marks to a past tutor for 30 days", async () => {
      vi.stubEnv('MADE_UP_VIEWER', 'tutor');
      const kinds = async (id: string) => (await getCircleRosters(id)).changeKinds;
      expect(await kinds('made-up-riverside')).toContain('ACTIVITY_DATES');
      expect(await kinds('made-up-riverside')).not.toContain('ENDED_ADD');
      // Taken to cluster-notebook's own checks (here a change already waiting, or a start in the future), not refused as not theirs.
      expect((await edit('made-up-riverside', { action: 'dates', startDate: '2999-01-01', endDate: null })).status).toBe(422);
      // Aspen ended ten days ago: its past tutor corrects the marks, and nothing else.
      expect(await kinds('made-up-aspen')).toEqual(['CORRECT']);
      expect(await read(await edit('made-up-aspen', { action: 'endedRemove', ...who('made-up-dev') }))).toEqual([403, { problem: 'forbidden' }]);
      expect(await read(await edit('made-up-aspen', { action: 'dates', startDate: '2024-09-02', endDate: null }))).toEqual([403, { problem: 'forbidden' }]);
    });

    test('someone added to an ended circle with the Completed mark waits, drawn; then another change waits for it', async () => {
      expect(await read(await edit('made-up-willow', { action: 'endedAdd', ...who('made-up-hal'), coFacilitator: false, items: null, completed: true })))
        .toEqual([422, { problem: 'edit.ALREADY_ON_ACTIVITY' }]);
      expect((await edit('made-up-willow', { action: 'endedAdd', ...who('made-up-ana'), coFacilitator: false, items: null, completed: false })).status).toBe(200);
      const r = await getCircleRosters('made-up-willow');
      expect(r.waiting.at(-1)).toMatchObject({
        kind: 'ENDED_ADD', status: 'PENDING', people: [{ individualId: 'made-up-ana' }], items: [{ name: 'Book 1', startDate: '2025-05-01', completed: false }],
      });
      expect(r.changes).toEqual([]);
      expect(await read(await edit('made-up-willow', { action: 'endedRemove', ...who('made-up-hal') }))).toEqual([422, { problem: 'edit.CHANGE_PENDING' }]);
      // Taken back while PENDING (#132, cn #775): then another change may be asked for.
      expect((await change(post({ place: NUCLEUS_A, action: 'cancel', changeId: r.waiting.at(-1)!.id }))).status).toBe(200);
      expect((await getCircleRosters('made-up-willow')).waiting).toEqual([]);
    });

    test("a tutor's Current mark, never a participant's; one not in SRP isn't taken off", async () => {
      expect(await read(await edit('made-up-linden', { action: 'endedCurrent', ...who('made-up-ana'), current: false }))).toEqual([422, { problem: 'edit.NO_CURRENT_MARK' }]);
      expect(await read(await edit('made-up-linden', { action: 'endedCurrent', ...who('made-up-sam', 'FACILITATOR'), current: true }))).toEqual([422, { problem: 'edit.NO_CHANGE' }]);
      expect((await edit('made-up-linden', { action: 'endedCurrent', ...who('made-up-sam', 'FACILITATOR'), current: false })).status).toBe(200);
      expect((await getCircleRosters('made-up-linden')).waiting.at(-1)).toMatchObject({ kind: 'ENDED_CURRENT', people: [{ current: false }] });
      expect(await read(await edit('made-up-maple', { action: 'endedRemove', ...who('made-up-kim', 'FACILITATOR') }))).toEqual([422, { problem: 'edit.PERSON_NOT_IN_SRP' }]);
    });

    test("a participant's Completed mark on the book (#135, cn's CORRECT): waits, drawn; refused in activity-ui's words", async () => {
      const mark = (individualId: string, completed: boolean, studyItem = 'Book 1') =>
        edit('made-up-aspen', { action: 'correct', studyItem, itemStartDate: '2024-09-01', individualId, completed });
      expect(await read(await mark('made-up-dev', false, 'Book 3'))).toEqual([422, { problem: 'edit.NO_SUCH_ITEM' }]);
      expect(await read(await mark('made-up-dev', true))).toEqual([422, { problem: 'edit.NO_CHANGE' }]);
      expect((await mark('made-up-dev', false)).status).toBe(200);
      const r = await getCircleRosters('made-up-aspen');
      expect(r.waiting.at(-1)).toMatchObject({ kind: 'CORRECT', item: { name: 'Book 1', startDate: '2024-09-01' }, people: [{ individualId: 'made-up-dev', completed: false }] });
      expect(r.changes).toEqual([]);
    });

    test('dates: none in the future, no end on an open circle; an open one moves its start', async () => {
      expect(await read(await edit('made-up-camp-1', { action: 'dates', startDate: '2099-01-01', endDate: null }))).toEqual([422, { problem: 'edit.BAD_DATE' }]);
      expect(await read(await edit('made-up-camp-1', { action: 'dates', startDate: null, endDate: '2000-01-01' }))).toEqual([422, { problem: 'edit.BAD_DATE' }]);
      expect(await read(await edit('made-up-cedar', { action: 'dates', startDate: null, endDate: '2026-04-01' }))).toEqual([422, { problem: 'edit.ACTIVITY_NOT_COMPLETED' }]);
      expect((await edit('made-up-cedar', { action: 'dates', startDate: '2026-03-16', endDate: null })).status).toBe(200);
      expect((await getCircleRosters('made-up-cedar')).waiting.at(-1)).toMatchObject({ kind: 'ACTIVITY_DATES', startDate: '2026-03-16', endDate: null });
    });

    test("a circle's tutor is never Co-, and its one book is never named: refused unsent", async () => {
      expect((await edit('made-up-aspen', { action: 'endedAdd', ...who('made-up-ana', 'FACILITATOR'), coFacilitator: true, items: null })).status).toBe(400);
      const items = [{ studyItem: 'Book 1', itemStart: null, completed: true }];
      expect((await edit('made-up-aspen', { action: 'endedAdd', ...who('made-up-ana'), coFacilitator: false, items })).status).toBe(400);
    });
  });
});
