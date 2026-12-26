import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { signedIn } = vi.hoisted(() => ({ signedIn: { value: true } }));
vi.mock('@/lib/session', () => ({ isSignedIn: async () => signedIn.value }));

import { GET, POST } from './route';
import { getMyStudy } from '@/lib/clusterNotebook';

// My study's own SRP check (Q35 B) on made-up data: a POST asks once, a GET only reads, and once it's done myStudy has
// Sam's own SRP record.

const URL = 'http://localhost/api/my-study/srp-check';
const post = (headers: Record<string, string> = { 'Content-Type': 'application/json', Origin: 'http://localhost' }) =>
  new Request(URL, { method: 'POST', body: '{}', headers });
const read = async (res: Response) => [res.status, await res.json()];
const store = () => (globalThis as { madeUpStoreV8?: { srpCheckAskedAt: number | null } }).madeUpStoreV8!;

beforeEach(() => {
  vi.stubEnv('MADE_UP_DATA', '1');
  vi.stubEnv('MADE_UP_VIEWER', 'tutor');
  signedIn.value = true;
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

describe('/api/my-study/srp-check', () => {
  test('signed out: 401 for both, asking nothing', async () => {
    signedIn.value = false;
    expect(await read(await POST(post()))).toEqual([401, { problem: 'signedOut' }]);
    expect(await read(await GET())).toEqual([401, { problem: 'signedOut' }]);
  });

  test('a POST is taken only as JSON from this app\'s own origin', async () => {
    expect((await POST(post({ 'Content-Type': 'text/plain', Origin: 'http://localhost' }))).status).toBe(403);
    expect((await POST(post({ 'Content-Type': 'application/json', Origin: 'https://elsewhere.example' }))).status).toBe(403);
  });

  test('asks once, reads after; the records arrive only once it is done', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-26T12:00:00Z'), toFake: ['Date'] });
    expect(await read(await GET())).toEqual([200, { check: expect.objectContaining({ status: null, queued: false }) }]);
    // Asked for by nothing before (the made-up store is made by that first read).
    expect(store().srpCheckAskedAt).toBeNull();
    const srpRows = async () => (await getMyStudy()).books.flatMap(b => b.records).filter(r => r.source.startsWith('srp')).length;
    expect(await srpRows()).toBe(0);

    expect(await read(await POST(post()))).toEqual([200, { check: expect.objectContaining({ status: 'PENDING', requestedAt: '2026-12-26T12:00:00.000Z', queued: true }) }]);
    // Asked again (a second tab): none queued.
    expect(await read(await POST(post()))).toEqual([200, { check: expect.objectContaining({ status: 'PENDING', queued: false }) }]);

    vi.setSystemTime(Date.parse('2026-12-26T12:00:06Z'));
    expect(await read(await GET())).toEqual([200, { check: expect.objectContaining({ status: 'DONE', checkedAt: '2026-12-26T12:00:05.000Z' }) }]);
    expect(await srpRows()).toBe(2);
    expect((await getMyStudy()).unmatched.map(r => r.studyItem)).toEqual(['Book 7 (pilot edition)', 'Spiritual Empowerment of Junior Youth']);
  });
});
