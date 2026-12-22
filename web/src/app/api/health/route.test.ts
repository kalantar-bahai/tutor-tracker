import { afterEach, expect, test, vi } from 'vitest';
import { GET } from './route';

afterEach(() => vi.unstubAllEnvs());

test('names the service and the deployed commit', async () => {
  vi.stubEnv('VERCEL_GIT_COMMIT_SHA', 'abc123');
  expect(await GET().json()).toEqual({ service: 'tutor-tracker', commit: 'abc123' });
});

test('the commit is null outside Vercel', async () => {
  vi.stubEnv('VERCEL_GIT_COMMIT_SHA', undefined);
  expect(await GET().json()).toEqual({ service: 'tutor-tracker', commit: null });
});
