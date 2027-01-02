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
  id, title: id, completed: false, suspended: false, book, unitNumber: null, place: 'Nucleus A', placeId: 'north', startedOn: '2026-09-07',
  tutors: [{ individualId: 't', displayName: 'Tia Tutor', account: 'hasAccount', inSrp: true }],
  participantCount: 3, sectionsDone: 4, sectionTotal: 33, lastGatheringOn: '2026-12-15', ...more,
});
const tutor = (id: string, displayName: string, more: Partial<StudyTutor> = {}): StudyTutor => ({
  individualId: id, displayName, account: 'none', inSrp: true, openCircles: 1, completedCircles: 0, suspendedCircles: 0, lastGatheringOn: '2026-12-15', ...more,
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
  const open = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  const rows = () => screen.queryAllByRole('link').map(l => l.getAttribute('href'));

  test('places start closed, with their counts; tapping one opens it, again closes it', () => {
    show(<AreaCircles circles={[circle('a'), circle('b'), circle('c', { place: 'Southside', placeId: 'south' })]} today={TODAY} />);
    const heads = screen.getAllByRole('button', { expanded: false }).filter(b => b.getAttribute('aria-controls'));
    expect(heads.map(h => h.textContent)).toEqual(['▶Nucleus A2 circles', '▶Southside1 circle']);
    expect(rows()).toEqual([]);
    open(/Nucleus A/);
    expect(rows()).toEqual(['/circles/a?from=accompanying', '/circles/b?from=accompanying']);
    open(/Nucleus A/);
    expect(rows()).toEqual([]);
  });

  test('a row: the book first, then place and start, tutors, participants and progress, the last gathering', () => {
    show(<AreaCircles circles={[circle('Riverside')]} today={TODAY} />);
    open(/Nucleus A/);
    const row = screen.getByRole('link');
    const lines = [...row.children].map(c => c.textContent);
    expect(lines).toEqual([
      'Book 1: Reflections›',
      'Nucleus A · Started Mon, Sep 7, 2026, started less than 6 months ago',
      'Tia Tutor',
      '3 participants · 4 of 33 sections',
      'Last gathering Tue, Dec 15, 2026',
    ]);
    expect(within(row).getByRole('img', { name: 'Can sign in' })).toBeTruthy();
    expect(within(row).queryByRole('img', { name: 'Not linked to SRP yet' })).toBeNull();
  });

  test('a tutor kept on the circle here only, whom SRP does not have on it, gets a red dot', () => {
    show(<AreaCircles circles={[circle('a', { tutors: [{ individualId: 'n', displayName: 'Nia New', account: 'none', inSrp: false }] })]} today={TODAY} />);
    open(/Nucleus A/);
    expect(within(screen.getByRole('link')).getByRole('img', { name: 'Not linked to SRP yet' })).toBeTruthy();
  });

  test('age colours an active start: green, dark yellow from 6 months, red from a year; a completed one stays grey', () => {
    show(<AreaCircles circles={[
      circle('young', { startedOn: '2026-07-01' }), circle('half', { startedOn: '2026-06-23' }),
      circle('year', { startedOn: '2025-12-23' }), circle('done', { startedOn: '2025-01-01', completed: true }),
    ]} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    open(/Nucleus A/);
    const started = (id: string) => [...document.querySelectorAll(`a[href^="/circles/${id}?"] span`)]
      .find(e => e.textContent?.startsWith('Started'))!;
    expect(started('young').className).toContain('text-[#276749]');
    expect(started('half').className).toContain('text-[#975a16]');
    expect(started('year').className).toContain('text-[#c53030]');
    expect(started('done').className).not.toMatch(/text-\[/);
    expect(document.querySelector('a[href^="/circles/year?"]')!.textContent).toContain('started a year or more ago');
    expect(document.querySelector('a[href^="/circles/done?"]')!.textContent).not.toContain('ago');
    expect(document.querySelector('a[href^="/circles/done?"]')!.textContent).toContain('Completed');
  });

  test('a suspended circle (#103): under Completed, tagged "Suspended"', () => {
    show(<AreaCircles circles={[circle('stopped', { completed: true, suspended: true })]} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: 'Completed' }));
    open(/Nucleus A/);
    expect(rows()).toEqual(['/circles/stopped?from=accompanying']);
    const row = document.querySelector('a[href^="/circles/stopped?"]')!;
    expect(row.textContent).toContain('Suspended');
    expect(row.textContent).not.toContain('Completed');
  });

  test('no start date: the place alone, and last in its place; no sections set up: no "n of m"; a tutor not held: no icon', () => {
    show(<AreaCircles circles={[
      circle('none', { startedOn: null, sectionTotal: 0, tutors: [{ individualId: null, displayName: 'Pat Unheld', account: 'hasAccount', inSrp: true }] }),
      circle('dated'),
    ]} today={TODAY} />);
    open(/Nucleus A/);
    expect(rows()).toEqual(['/circles/dated?from=accompanying', '/circles/none?from=accompanying']);
    const row = document.querySelector('a[href^="/circles/none?"]')!;
    expect(row.children[1].textContent).toBe('Nucleus A');
    expect(row.textContent).not.toContain('sections');
    expect(within(row as HTMLElement).queryByRole('img')).toBeNull();
  });

  test('status: Active to start, then Completed or All', () => {
    show(<AreaCircles circles={[circle('a'), circle('b', { completed: true })]} today={TODAY} />);
    expect(screen.getByRole('button', { name: 'Active' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe('1 circle');
    fireEvent.click(screen.getByRole('button', { name: 'Completed' }));
    open(/Nucleus A/);
    expect(rows()).toEqual(['/circles/b?from=accompanying']);
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(rows()).toEqual(['/circles/a?from=accompanying', '/circles/b?from=accompanying']);
  });

  test('place: type, pick a match, that place shows open; × clears it', () => {
    show(<AreaCircles circles={[circle('a'), circle('c', { place: 'Southside', placeId: 'south' }), circle('d', { place: 'Hilltop', placeId: 'hill' })]} today={TODAY} />);
    fireEvent.change(screen.getByLabelText('Place'), { target: { value: 'u' } });
    const matches = within(screen.getByRole('list', { name: 'Matching places' })).getAllByRole('button');
    expect(matches.map(m => m.textContent)).toEqual(['Nucleus A · 1 circle', 'Southside · 1 circle']);
    fireEvent.click(matches[1]);
    expect((screen.getByLabelText('Place') as HTMLInputElement).value).toBe('Southside');
    expect(screen.queryByRole('list', { name: 'Matching places' })).toBeNull();
    expect(rows()).toEqual(['/circles/c?from=accompanying']);
    fireEvent.click(screen.getByRole('button', { name: 'Clear place' }));
    expect(screen.getByRole('status').textContent).toBe('3 circles');
    fireEvent.change(screen.getByLabelText('Place'), { target: { value: 'zed' } });
    expect(screen.getByText('No place with circles matches that name.')).toBeTruthy();
  });

  test('book: All books, then those among the circles shown, and one for circles matching no book', () => {
    show(<AreaCircles circles={[circle('a'), circle('b', { book: { key: '3', number: 3, title: 'Children' } }), circle('c', { book: null })]} today={TODAY} />);
    const menu = screen.getByLabelText('Book') as HTMLSelectElement;
    expect([...menu.options].map(o => o.textContent)).toEqual(['All books', 'Book 1: Reflections', 'Book 3: Children', 'Book not in the book list']);
    fireEvent.change(menu, { target: { value: '3' } });
    open(/Nucleus A/);
    expect(rows()).toEqual(['/circles/b?from=accompanying']);
    fireEvent.click(screen.getByRole('button', { name: 'Completed' }));
    expect(screen.getByText('No circles match.')).toBeTruthy();
    expect(menu.value).toBe('3');
  });

  test('coming back: the filters and the open places are as they were', () => {
    const circles = [circle('a'), circle('b', { completed: true }), circle('c', { place: 'Southside', placeId: 'south' })];
    const first = show(<AreaCircles circles={circles} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    open(/Southside/);
    first.unmount();
    show(<AreaCircles circles={circles} today={TODAY} />);
    expect(screen.getByRole('button', { name: 'All' }).getAttribute('aria-pressed')).toBe('true');
    expect(rows()).toEqual(['/circles/c?from=accompanying']);
  });

  test('no circles at all: says so, without filters', () => {
    show(<AreaCircles circles={[]} today={TODAY} />);
    expect(screen.getByText('No study circles in your areas.')).toBeTruthy();
    expect(screen.queryByLabelText('Place')).toBeNull();
  });
});

describe('tutors', () => {
  const tutors = [
    tutor('b', 'Ben Invited', { account: 'invited', openCircles: 2, completedCircles: 1, suspendedCircles: 1 }),
    tutor('a', 'Ana Example', { account: 'hasAccount', lastGatheringOn: null }),
  ];

  test('by name, with icons, counts and the last gathering; suspended apart from completed, and only when there are some (Q71-1)', () => {
    show(<TutorList tutors={tutors} />);
    const rows = screen.getAllByRole('button');
    expect(rows.map(r => r.textContent)).toEqual([
      '▶Ana Example1 active · 0 completed · No gatherings recorded yet',
      '▶Ben Invited2 active · 1 completed · 1 suspended · Last gathering Tue, Dec 15, 2026',
    ]);
    expect(within(rows[1]).getByRole('img', { name: 'Invited, not yet signed in' })).toBeTruthy();
  });

  test('a tutor SRP does not have yet gets a red dot', () => {
    show(<TutorList tutors={[...tutors, tutor('n', 'Nia New', { inSrp: false })]} />);
    const dots = screen.getAllByRole('button').map(r => within(r).queryAllByRole('img', { name: 'Not linked to SRP yet' }).length);
    expect(dots).toEqual([0, 0, 1]);
  });

  test('search by name', () => {
    show(<TutorList tutors={tutors} />);
    fireEvent.change(screen.getByLabelText('Find a tutor'), { target: { value: 'ben' } });
    expect(screen.getAllByRole('button').map(r => r.getAttribute('aria-expanded'))).toEqual(['false']);
    fireEvent.change(screen.getByLabelText('Find a tutor'), { target: { value: 'zed' } });
    expect(screen.getByRole('status').textContent).toBe('No tutor matches that name.');
  });

  test("a row opens to load that tutor's circles, open first, each a link; tapping again closes it", async () => {
    tutorCirclesAction.mockResolvedValue({ circles: [circle('Willow', { completed: true }), circle('Birch'), circle('Maple', { completed: true, suspended: true })] });
    show(<TutorList tutors={tutors} />);
    const row = screen.getByRole('button', { name: /Ben Invited/ });
    await act(async () => fireEvent.click(row));
    expect(tutorCirclesAction).toHaveBeenCalledWith('b');
    expect(row.getAttribute('aria-expanded')).toBe('true');
    const links = within(document.getElementById(row.getAttribute('aria-controls')!)!).getAllByRole('link');
    expect(links.map(l => l.getAttribute('href'))).toEqual(['/circles/Birch?from=accompanying', '/circles/Maple?from=accompanying', '/circles/Willow?from=accompanying']);
    expect(links.map(l => l.textContent)).toEqual([
      'Book 1: Reflections · Nucleus A›Active · 4 of 33 sections',
      'Book 1: Reflections · Nucleus A›Suspended · 4 of 33 sections',
      'Book 1: Reflections · Nucleus A›Completed · 4 of 33 sections',
    ]);
    fireEvent.click(row);
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryAllByRole('link')).toEqual([]);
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
    expect(screen.getByRole('link').getAttribute('href')).toBe('/circles/Birch?from=accompanying');
  });

  test('no tutors: says so, without a search', () => {
    show(<TutorList tutors={[]} />);
    expect(screen.getByText('No tutors in your areas.')).toBeTruthy();
    expect(screen.queryByLabelText('Find a tutor')).toBeNull();
  });
});

test('tabs: links, the current one marked', () => {
  show(<HomeTabs tabs={['mine', 'study', 'accompanying']} current="accompanying" />);
  expect(screen.getAllByRole('link').map(l => l.textContent)).toEqual(['My circles', 'My study', 'Accompanying']);
  expect(screen.getByRole('link', { name: 'Accompanying' }).getAttribute('aria-current')).toBe('page');
  expect(screen.getByRole('link', { name: 'My study' }).getAttribute('href')).toBe('/?tab=study');
  expect(screen.getByRole('link', { name: 'My circles' }).getAttribute('aria-current')).toBeNull();
  expect(screen.getByRole('link', { name: 'My circles' }).getAttribute('href')).toBe('/?tab=mine');
});
