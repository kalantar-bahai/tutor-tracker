import { describe, test, expect, vi, beforeEach } from 'vitest';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ getToken: vi.fn(async () => 'test-token') })),
}));

import { auth } from '@clerk/nextjs/server';
import { ClusterNotebookCodedError, ClusterNotebookForbiddenError, request } from './request';

const mockFetch = vi.fn();

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, statusText: ok ? 'OK' : 'Error', json: async () => body };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', mockFetch);
});

describe('request', () => {
  test('forwards the Clerk session token as a Bearer Authorization header', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ data: { me: null } }));
    await request('query GetMe { me { id } }');
    const [, init] = mockFetch.mock.calls[0];
    expect(init.headers.Authorization).toBe('Bearer test-token');
  });

  test('sends unauthenticated, with a warning, when there is no session token', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(auth).mockResolvedValueOnce({ getToken: vi.fn(async () => null) } as never);
    mockFetch.mockResolvedValue(jsonResponse({ data: { me: null } }));
    await expect(request('query GetMe { me { id } }')).resolves.toEqual({ me: null });
    const [, init] = mockFetch.mock.calls[0];
    expect('Authorization' in init.headers).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test('FORBIDDEN becomes ClusterNotebookForbiddenError, whatever the message', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ errors: [{ message: 'Not authenticated.', extensions: { code: 'FORBIDDEN' } }] }));
    await expect(request('query { me { id } }')).rejects.toBeInstanceOf(ClusterNotebookForbiddenError);
  });

  test('another code becomes ClusterNotebookCodedError carrying the code', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ errors: [{ message: 'No such circle', extensions: { code: 'NOT_FOUND' } }] }));
    const err = await request('query { me { id } }').catch((e: Error) => e) as ClusterNotebookCodedError;
    expect(err).toBeInstanceOf(ClusterNotebookCodedError);
    expect(err.code).toBe('NOT_FOUND');
    expect(err.upstreamMessage).toBe('No such circle');
  });

  test('an uncoded error is a plain Error with the upstream message', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ errors: [{ message: 'boom' }] }));
    const err = await request('query { me { id } }').catch((e: Error) => e) as ClusterNotebookCodedError;
    expect(err).not.toBeInstanceOf(ClusterNotebookForbiddenError);
    expect(err).not.toBeInstanceOf(ClusterNotebookCodedError);
    expect(err.message).toContain('boom');
  });

  test('an HTTP failure throws', async () => {
    mockFetch.mockResolvedValue(jsonResponse({}, false, 502));
    await expect(request('query { me { id } }')).rejects.toThrow('502');
  });
});
