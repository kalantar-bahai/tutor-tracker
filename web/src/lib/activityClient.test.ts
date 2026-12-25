import { SaveError } from '@kalantar-bahai/activity-ui';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { activityClient } from './activityClient';

// Add person's Save as the person form reads it (activity-ui's SaveError).

const client = activityClient(problem => `said: ${problem}`);
const fetchMock = vi.fn();
const answer = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const save = () => client.createPerson('Example Cluster', { firstName: 'Rae' }, 'locality:set-n1');
const failure = async () => save().then(() => null, (e: unknown) => e as SaveError);

afterEach(() => { vi.unstubAllGlobals(); fetchMock.mockReset(); });

describe('Add person (createPerson)', () => {
  test('sends the cluster, the patch and the place (a Location.id), and gives back who was made', async () => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReturnValue(answer({ details: { individual: { id: 'p9' } } }));
    expect(await save()).toEqual({ individual: { id: 'p9' } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/activity/people');
    expect(JSON.parse(init.body)).toEqual({ cluster: 'Example Cluster', patch: { firstName: 'Rae' }, place: 'set-n1' });
  });

  test("a refusal keeps cluster-notebook's words and code; this app's own refusals are in its words", async () => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReturnValueOnce(answer({ error: 'That phone number is not valid.', code: 'BAD_PHONE', index: 1 }, 422));
    expect(await failure()).toMatchObject({ kind: 'refused', message: 'That phone number is not valid.', code: 'BAD_PHONE', index: 1 });
    fetchMock.mockReturnValueOnce(answer({ problem: 'forbidden' }, 403));
    expect(await failure()).toMatchObject({ kind: 'refused', message: 'said: forbidden' });
  });

  test("no answer, or a failure: it couldn't confirm, so the form asks before a second Save", async () => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReturnValueOnce(answer({ problem: 'failed' }, 502));
    expect(await failure()).toMatchObject({ kind: 'unconfirmed' });
    fetchMock.mockRejectedValueOnce(new TypeError('network'));
    expect(await failure()).toMatchObject({ kind: 'unconfirmed' });
    fetchMock.mockReturnValueOnce(Promise.resolve(new Response('', { status: 200 })));
    expect(await failure()).toMatchObject({ kind: 'unconfirmed' });
  });

  test('a place that is no locality value is sent as none, for cluster-notebook to refuse', async () => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReturnValue(answer({ problem: 'forbidden' }, 403));
    await client.createPerson('Example Cluster', { firstName: 'Rae' }, 'Northside').catch(() => {});
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).place).toBeNull();
  });
});
