// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';
import type { MySrpCheck } from '@/lib/clusterNotebook/types';
import { srpCheckState } from '@/lib/activityClient';

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

import MyStudyCheck from './MyStudyCheck';

// My study's own SRP check (Q35 B): one quiet line, and the page read again once when a check it waited for is done.

const check = (more: Partial<MySrpCheck> = {}): MySrpCheck => ({
  status: 'PENDING', requestedAt: '2026-12-26T12:00:00Z', checkedAt: null, retryAfter: null, held: null, queued: true, waitingFor: null, unreadableRecords: null, ...more,
});
let answers: MySrpCheck[];
const calls: string[] = [];

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-26T12:00:00Z') });
  refresh.mockReset();
  calls.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? 'GET'} ${url}`);
    return Response.json({ check: answers.shift() ?? null });
  }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const show = () => render(<NextIntlClientProvider locale="en" messages={messages}><MyStudyCheck /></NextIntlClientProvider>);
const settle = async (ms = 0) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

describe('MyStudyCheck', () => {
  test('asks once, reads every 15 s while it looks, then reads the page again once', async () => {
    answers = [check(), check({ status: 'RUNNING' }), check({ status: 'DONE', checkedAt: '2026-12-26T12:00:20Z' })];
    show();
    await settle();
    expect(screen.getByText('Looking for additional records…')).toBeTruthy();
    expect(calls).toEqual(['POST /api/my-study/srp-check']);
    await settle(15_000);
    await settle(15_000);
    expect(calls).toEqual(['POST /api/my-study/srp-check', 'GET /api/my-study/srp-check', 'GET /api/my-study/srp-check']);
    expect(screen.getByText(/^Checked /)).toBeTruthy();
    expect(refresh).toHaveBeenCalledTimes(1);
    await settle(60_000);
    expect(calls).toHaveLength(3);
  });

  test("held by SRP's daily limit: activity-ui's words, and it isn't read again (#139)", async () => {
    answers = [check({ waitingFor: 'SRP_DAILY_LIMIT' })];
    show();
    await settle();
    expect(document.body.textContent).toContain("Today's limit is reached. Continues tomorrow.");
    expect(screen.queryByText('Looking for additional records…')).toBeNull();
    await settle(60_000);
    expect(calls).toEqual(['POST /api/my-study/srp-check']);
    expect(srpCheckState(check({ waitingFor: 'SRP_DAILY_LIMIT' })).waitingFor).toBe('SRP_DAILY_LIMIT');
  });

  test('already done (checked within the day): says when, and reads nothing again', async () => {
    answers = [check({ status: 'DONE', checkedAt: '2026-12-26T11:55:00Z', queued: false })];
    show();
    await settle();
    expect(screen.getByText('Checked 5 min ago')).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  test('records that couldn\'t be read: how many, after "Checked"; and why, only where cluster-notebook gives it', async () => {
    answers = [check({ status: 'DONE', checkedAt: '2026-12-26T11:55:00Z', queued: false, unreadableRecords: { count: 2, records: null } })];
    show();
    await settle();
    expect(document.body.textContent).toContain("2 records couldn't be read.");
    expect(srpCheckState(check({ status: 'DONE', unreadableRecords: { count: 2, records: [
      { section: 'BOOKS_AND_COURSES', listName: 'StudyCircles', reason: 'missing grade', studyItem: 'Book 3 (G1)' },
      { section: 'ACTIVITY_HISTORY', listName: null, reason: 'bad date', studyItem: null },
    ] } })).unreadableRecords).toEqual({ count: 2, records: [
      { section: 'Books and Courses', label: 'Book 3 (G1)', reason: 'missing grade' },
      { section: 'Activity History', label: null, reason: 'bad date' },
    ] });
    expect(srpCheckState(check({ status: 'DONE', unreadableRecords: { count: 1, records: [{ section: 'BOOKS_AND_COURSES', listName: 'StudyCircles', reason: 'r', studyItem: null }] } }))
      .unreadableRecords?.records?.[0].label).toBe('StudyCircles');
  });

  test('not in SRP, or never checked: nothing shown', async () => {
    answers = [check({ status: null, held: 'NOT_IN_SRP', queued: false })];
    const { container } = show();
    await settle();
    expect(container.textContent).toBe('');
  });

  test('a failed answer: the app\'s words, and no Try again (#85)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ problem: 'failed' }, { status: 502 })));
    show();
    await settle(5_000);
    expect(screen.getByRole('alert').textContent).toContain(messages.problem.failed);
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('a failed check: when cluster-notebook will try again, in the cluster\'s day and time, and no Try again (#85)', async () => {
    // Failed at 12:00 UTC (7:00 AM in New York); cluster-notebook asks again a day later.
    answers = [check({ status: 'FAILED', queued: false, retryAfter: '2026-12-27T12:00:00Z' })];
    show();
    await settle();
    expect(document.body.textContent).toContain("Couldn't check. Will try again tomorrow at 7:00 AM.");
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('srpCheckState', () => {
  test('cluster-notebook\'s check as activity-ui\'s', () => {
    expect(srpCheckState(check({ status: 'RUNNING' }))).toMatchObject({ status: 'RUNNING', startedAt: '2026-12-26T12:00:00Z', error: null, entries: [], books: [] });
    expect(srpCheckState(check({ status: 'FAILED', retryAfter: '2026-12-26T12:10:00Z' }))).toMatchObject({ status: 'FAILED', retryAfter: '2026-12-26T12:10:00Z', error: null });
    expect(srpCheckState(check({ status: null }))).toMatchObject({ status: 'NOT_FOUND', error: 'NOT_IN_SRP' });
    expect(srpCheckState(check({ status: 'DONE', held: 'NOT_IN_SRP' }))).toMatchObject({ status: 'NOT_FOUND', error: 'NOT_IN_SRP' });
    expect(srpCheckState(null)).toMatchObject({ status: 'NOT_FOUND', error: 'NOT_IN_SRP' });
  });
});
