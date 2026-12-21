import { afterEach, describe, expect, test, vi } from 'vitest';

const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock('@clerk/nextjs/server', () => ({ auth }));

import { getMyCircles } from './clusterNotebook';
import { request } from './clusterNotebook/request';
import { madeUpData } from './madeUpSwitch';
import { isSignedIn } from './session';

function given(nodeEnv: string, made: string | undefined) {
  vi.stubEnv('NODE_ENV', nodeEnv);
  vi.stubEnv('MADE_UP_DATA', made);
  auth.mockResolvedValue({ userId: null, getToken: async () => null });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('made-up data and the sign-in bypass', () => {
  test.each([
    ['production', '1'], ['production', undefined], ['development', undefined], ['development', '0'], ['development', ''],
  ])('are both off with NODE_ENV=%s MADE_UP_DATA=%s', async (nodeEnv, made) => {
    given(nodeEnv, made);
    const fetch = vi.fn(async () => Response.json({ data: { myStudyCircles: [] } }));
    vi.stubGlobal('fetch', fetch);
    expect(madeUpData()).toBe(false);
    await expect(isSignedIn()).resolves.toBe(false);
    // The real cluster-notebook is asked, never the made-up data.
    await expect(getMyCircles()).resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('are both on in development with MADE_UP_DATA=1, and then cluster-notebook is never called', async () => {
    given('development', '1');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await expect(isSignedIn()).resolves.toBe(true);
    await expect(getMyCircles()).resolves.not.toHaveLength(0);
    await expect(request('query { me { id } }')).rejects.toThrow('made-up data is on');
    expect(fetch).not.toHaveBeenCalled();
    expect(auth).not.toHaveBeenCalled();
  });
});
