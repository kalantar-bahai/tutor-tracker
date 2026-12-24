import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { signedIn } = vi.hoisted(() => ({ signedIn: { value: true } }));
vi.mock('@/lib/session', () => ({ isSignedIn: async () => signedIn.value }));

import { GET as people } from './people/route';
import { POST as change } from './changes/route';
import { GET as studyItems } from './study-items/route';
import { getCircleRosters, getCircleStarts } from '@/lib/clusterNotebook';

// The activity routes on made-up data: cluster-notebook's answers decide, the routes pass them on (#42).

const HILLTOP = 'made-up-place-hilltop';
const NORTHSIDE = 'made-up-place-northside';
const get = (url: string) => new Request(`http://localhost${url}`);
const JSON_FROM_HERE = { 'Content-Type': 'application/json', Origin: 'http://localhost' };
const post = (body: unknown, headers: Record<string, string> = JSON_FROM_HERE) =>
  new Request('http://localhost/api/activity/changes', { method: 'POST', body: JSON.stringify(body), headers });
const create = (more: Record<string, unknown> = {}) => ({
  place: HILLTOP, action: 'create', activityType: 'sc', startDate: '2027-01-10', studyItem: 'Book 2', facilitators: [], participants: ['made-up-ana'], ...more,
});
const read = async (res: Response) => [res.status, await res.json()];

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
      { id: 'made-up-ben', name: 'Ben Sample', place: 'Northside', homeNucleus: 'Northside', inSrp: true, ageCategory: 'YOUTH' },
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
    const [status, body] = await read(await change(post(create({ place: NORTHSIDE, studyItem: 'Book 7' }))));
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

  test('only a new study circle, or adding or taking off someone, from a place; anything else is refused unsent', async () => {
    const refused = [
      { action: 'suspend', place: HILLTOP, activityId: 'c', endDate: '2027-01-10' },
      { action: 'add', nucleus: 'Northside', activityId: 'made-up-riverside', individualId: 'made-up-jo', role: 'PARTICIPANT' },
      { action: 'add', place: HILLTOP, activityId: 'made-up-riverside', individualId: 'x'.repeat(201), role: 'PARTICIPANT' },
      { action: 'add', place: HILLTOP, activityId: 'made-up-riverside', individualId: 'made-up-jo', role: 'TUTOR' },
      create({ activityType: 'jyg' }),
      { ...create(), place: undefined, nucleus: 'Northside' },
      create({ startDate: 'soon' }),
      create({ participants: Array.from({ length: 101 }, (_, i) => `p${i}`) }),
      create({ studyItem: 'x'.repeat(201) }),
      'not json',
    ];
    for (const body of refused) expect((await change(post(body))).status).toBe(400);
    expect((await change(new Request('http://localhost/api/activity/changes', { method: 'POST', body: '{', headers: JSON_FROM_HERE }))).status).toBe(400);
  });

  test("a tutor adds someone to their own open circle and takes someone off; it waits for SRP", async () => {
    const at = { place: NORTHSIDE, activityId: 'made-up-riverside' };
    const [status, body] = await read(await change(post({ ...at, action: 'add', individualId: 'made-up-jo', role: 'PARTICIPANT' })));
    expect(status).toBe(200);
    expect(await read(await change(post({ ...at, action: 'remove', individualId: 'made-up-ana', role: 'PARTICIPANT' })))).toEqual([200, expect.anything()]);
    const { changes } = await getCircleRosters('made-up-riverside');
    expect(changes.slice(-2).map(c => [c.status, c.summary])).toEqual([
      ['waiting', 'Add Jo Placeholder to Riverside Book 1'], ['waiting', 'Remove Ana Example from Riverside Book 1'],
    ]);
    expect(changes.at(-2)!.id).toBe(body.change.id);
  });

  test("cluster-notebook's refusals of a person change: another's or a completed circle, already on, no longer on", async () => {
    const add = (activityId: string, individualId: string) => post({ place: NORTHSIDE, action: 'add', activityId, individualId, role: 'PARTICIPANT' });
    expect(await read(await change(add('made-up-maple-court', 'made-up-jo')))).toEqual([403, { problem: 'forbidden' }]);
    expect(await read(await change(add('made-up-elm', 'made-up-jo')))).toEqual([403, { problem: 'forbidden' }]);
    expect(await read(await change(add('made-up-riverside', 'made-up-cara')))).toEqual([422, { problem: 'alreadyOn' }]);
    expect(await read(await change(post({ place: NORTHSIDE, action: 'remove', activityId: 'made-up-riverside', individualId: 'made-up-jo', role: 'PARTICIPANT' }))))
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
});
