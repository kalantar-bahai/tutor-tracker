// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';
import type { CircleOverview, StudyTutor } from '@/lib/clusterNotebook/types';

const { tutorCirclesAction } = vi.hoisted(() => ({ tutorCirclesAction: vi.fn() }));
vi.mock('@/app/actions', () => ({ tutorCirclesAction }));

import AreaCircles from './AreaCircles';
import HomeTabs from './HomeTabs';
import TutorList from './TutorList';

const book = { key: '1', number: 1, title: 'Reflections' };
const circle = (id: string, more: Partial<CircleOverview> = {}): CircleOverview => ({
  id, title: id, completed: false, book, unitNumber: null, place: 'Northside',
  tutors: [{ individualId: 't', displayName: 'Tia Tutor', account: 'hasAccount' }],
  participantCount: 3, sectionsDone: 4, sectionTotal: 33, lastGatheringOn: '2026-12-15', ...more,
});
const tutor = (id: string, displayName: string, more: Partial<StudyTutor> = {}): StudyTutor => ({
  individualId: id, displayName, account: 'none', openCircles: 1, completedCircles: 0, lastGatheringOn: '2026-12-15', ...more,
});
const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">{ui}</NextIntlClientProvider>);
const TODAY = '2026-12-23';

afterEach(() => {
  cleanup();
  tutorCirclesAction.mockReset();
  // Each test a fresh visit: nothing kept for coming back.
  sessionStorage.clear();
  window.history.replaceState(null, '');
});

describe('circles in your areas', () => {
  test('a row: name, book, tutors with icons, counts and the last gathering; it opens the circle page', () => {
    show(<AreaCircles circles={[circle('Riverside')]} today={TODAY} showCompleted={false} />);
    const row = screen.getByRole('link', { name: /Riverside/ });
    expect(row.getAttribute('href')).toBe('/circles/Riverside?from=accompanying');
    expect(row.textContent).toContain('Book 1 · Reflections');
    expect(within(row).getByRole('img', { name: 'Can sign in' }).getAttribute('title')).toBe('Can sign in');
    expect(row.textContent).toContain('4 of 33 sections · 3 participants');
    expect(row.textContent).toContain('Last gathering Tue, Dec 15, 2026');
    expect(row.textContent).not.toContain('6 weeks');
  });

  test('6 weeks without a gathering: orange, and said for screen readers; a completed circle never is', () => {
    show(<AreaCircles circles={[circle('Quiet', { lastGatheringOn: '2026-11-11' }), circle('Done', { completed: true, lastGatheringOn: '2026-06-01' })]}
      today={TODAY} showCompleted />);
    const quiet = screen.getByText('Last gathering Wed, Nov 11, 2026', { exact: false });
    expect(quiet.className).toContain('text-[#c05621]');
    expect(quiet.textContent).toContain('No gathering for 6 weeks or more');
    const done = screen.getByRole('link', { name: /Done/ });
    expect(done.textContent).toContain('Completed');
    expect(done.textContent).not.toContain('6 weeks');
  });

  test('no sections set up: no "n of m"; a tutor not held: the name, no icon; no gathering yet', () => {
    show(<AreaCircles circles={[circle('Online', {
      sectionTotal: 0, sectionsDone: 0, lastGatheringOn: null,
      tutors: [{ individualId: null, displayName: 'Pat Unheld', account: 'hasAccount' }],
    })]} today={TODAY} showCompleted={false} />);
    const row = screen.getByRole('link', { name: /Online/ });
    expect(row.textContent).not.toContain('sections');
    expect(row.textContent).toContain('Pat Unheld');
    expect(within(row).queryByRole('img')).toBeNull();
    expect(row.textContent).toContain('No gatherings recorded yet');
  });

  test('grouped by place, with a heading for each; the toggle switches completed circles on and off', () => {
    const { unmount } = show(<AreaCircles circles={[circle('B', { place: 'Southside' }), circle('A')]} today={TODAY} showCompleted={false} />);
    expect(screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual(['Northside', 'Southside']);
    expect(screen.getByRole('link', { name: 'Show completed' }).getAttribute('href')).toBe('/?tab=accompanying&completed=1');
    unmount();
    show(<AreaCircles circles={[]} today={TODAY} showCompleted />);
    expect(screen.getByRole('link', { name: 'Hide completed' }).getAttribute('href')).toBe('/?tab=accompanying');
    expect(screen.getByText('No study circles in your areas.')).toBeTruthy();
  });
});

describe('tutors', () => {
  const tutors = [
    tutor('b', 'Ben Invited', { account: 'invited', openCircles: 2, completedCircles: 1 }),
    tutor('a', 'Ana Example', { account: 'hasAccount', lastGatheringOn: null }),
  ];

  test('by name, with icons, counts and the last gathering', () => {
    show(<TutorList tutors={tutors} />);
    const rows = screen.getAllByRole('button');
    expect(rows.map(r => r.textContent)).toEqual([
      '▶Ana Example1 open · 0 completed · No gatherings recorded yet',
      '▶Ben Invited2 open · 1 completed · Last gathering Tue, Dec 15, 2026',
    ]);
    expect(within(rows[1]).getByRole('img', { name: 'Invited, not yet signed in' })).toBeTruthy();
  });

  test('search by name', () => {
    show(<TutorList tutors={tutors} />);
    fireEvent.change(screen.getByLabelText('Find a tutor'), { target: { value: 'ben' } });
    expect(screen.getAllByRole('button').map(r => r.getAttribute('aria-expanded'))).toEqual(['false']);
    fireEvent.change(screen.getByLabelText('Find a tutor'), { target: { value: 'zed' } });
    expect(screen.getByRole('status').textContent).toBe('No tutor matches that name.');
  });

  test("a row opens to load that tutor's circles, open first, each a link; tapping again closes it", async () => {
    tutorCirclesAction.mockResolvedValue({ circles: [circle('Willow', { completed: true }), circle('Birch')] });
    show(<TutorList tutors={tutors} />);
    const row = screen.getByRole('button', { name: /Ben Invited/ });
    await act(async () => fireEvent.click(row));
    expect(tutorCirclesAction).toHaveBeenCalledWith('b');
    expect(row.getAttribute('aria-expanded')).toBe('true');
    const links = within(document.getElementById(row.getAttribute('aria-controls')!)!).getAllByRole('link');
    expect(links.map(l => l.getAttribute('href'))).toEqual(['/circles/Birch?from=accompanying', '/circles/Willow?from=accompanying']);
    expect(links[0].textContent).toContain('4 of 33 sections');
    expect(links[0].textContent).not.toContain('participants');
    expect(links[1].textContent).toContain('Completed');
    fireEvent.click(row);
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('link', { name: /Birch/ })).toBeNull();
  });

  test('a failed load says so, and opening again retries', async () => {
    tutorCirclesAction.mockResolvedValueOnce({ problem: 'failed' }).mockResolvedValueOnce({ circles: [] });
    show(<TutorList tutors={tutors} />);
    const row = screen.getByRole('button', { name: /Ana Example/ });
    await act(async () => fireEvent.click(row));
    expect(screen.getByRole('alert').textContent).toContain('Couldn’t load these circles');
    fireEvent.click(row);
    await act(async () => fireEvent.click(row));
    expect(screen.getByText('No circles to show.')).toBeTruthy();
  });

  test('coming back: the search and the open rows are as they were, and their circles load again', async () => {
    tutorCirclesAction.mockResolvedValue({ circles: [circle('Birch')] });
    const first = show(<TutorList tutors={tutors} />);
    fireEvent.change(screen.getByLabelText('Find a tutor'), { target: { value: 'ben' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Ben Invited/ })));
    first.unmount();
    tutorCirclesAction.mockClear();
    await act(async () => { show(<TutorList tutors={tutors} />); });
    expect((screen.getByLabelText('Find a tutor') as HTMLInputElement).value).toBe('ben');
    expect(screen.getByRole('button', { name: /Ben Invited/ }).getAttribute('aria-expanded')).toBe('true');
    expect(tutorCirclesAction).toHaveBeenCalledWith('b');
    expect(screen.getByRole('link', { name: /Birch/ })).toBeTruthy();
  });

  test('no tutors: says so, without a search', () => {
    show(<TutorList tutors={[]} />);
    expect(screen.getByText('No tutors in your areas.')).toBeTruthy();
    expect(screen.queryByLabelText('Find a tutor')).toBeNull();
  });
});

test('tabs: links, the current one marked', () => {
  show(<HomeTabs current="accompanying" />);
  expect(screen.getByRole('link', { name: 'Accompanying' }).getAttribute('aria-current')).toBe('page');
  expect(screen.getByRole('link', { name: 'My circles' }).getAttribute('aria-current')).toBeNull();
  expect(screen.getByRole('link', { name: 'My circles' }).getAttribute('href')).toBe('/?tab=mine');
});
