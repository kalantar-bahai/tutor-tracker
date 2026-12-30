// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';
import messages from '../../messages/en.json';
import type { Circle, CircleMember } from '@/lib/clusterNotebook/types';
import { CircleCovers, CircleGatherings, CircleRoster, CircleSections, GatheringNotes } from './CircleView';

const s = (number: number, retired = false) => ({ id: `s${number}`, unitNumber: 1, unitTitle: null, number, retired });
const m = (name: string, individualId: string | null, studiedCount: number | null, role: CircleMember['role'] = 'participant'): CircleMember =>
  ({ attendeeKey: `k-${name}`, individualId, displayName: name, role, studiedCount, inSrp: true, possibleMatch: false, completed: null });
const circle: Circle = {
  id: 'c', title: 'Riverside', book: { key: '1', number: 1, title: 'Reflections' }, unitNumber: null,
  sections: [s(1), s(2, true), s(3, true), s(4)], place: { id: 'p', kind: 'nucleus', clusterName: null }, canChangePeople: false, deleteOffered: false, editOffered: false, canRecord: true, canAddNote: true, rosterOthers: 2,
  roster: [m('Tia Tutor', 't', null, 'tutor'), m('Ana', 'a', 1, 'participant'), m('Gus', null, null)],
  summary: { id: 'c', title: 'c', completed: false, suspended: false, book: null, unitNumber: null, place: 'Nucleus A', placeId: 'n', startedOn: null, tutors: [], participantCount: 0, sectionsDone: 0, sectionTotal: 0, lastGatheringOn: null, completedOn: null, startedOnPrecision: null, completedOnPrecision: null, participantsCompleted: null, participantsOnLastBook: null },
  completed: false, suspended: false, gatheringNotes: [{ gatheringId: 'g1', date: '2026-12-01', note: 'First line\nSecond line' }], studiedSectionIds: ['s1', 's2'],
  gatherings: [
    { id: 'g2', date: '2026-12-08', sections: [s(2)], attendeeCount: 3, note: '' },
    { id: 'g1', date: '2026-12-01', sections: [s(1)], attendeeCount: 2, note: 'First line\nSecond line' },
  ],
};
const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">{ui}</NextIntlClientProvider>);

afterEach(cleanup);

describe('circle page', () => {
  test('the grid shows retired sections only where studied, and counts per unit', () => {
    show(<CircleSections circle={circle} />);
    expect(screen.getAllByRole('listitem').map(li => li.textContent)).toEqual(['1Section 1, studied', '2Section 2, studied', '4Section 4, not yet']);
    expect(screen.getByRole('heading', { level: 3 }).textContent).toContain('2 of 3');
  });

  test('two cards (#64): tutors, then participants with who else there is and what the counts mean', () => {
    show(<CircleRoster circle={circle} role="tutor" />);
    expect(screen.getAllByRole('listitem').map(li => li.textContent)).toEqual(['Tia Tutor']);
    expect(screen.queryByText(/others on the circle/)).toBeNull();
    expect(screen.queryByText(/Beside each name/)).toBeNull();
    cleanup();
    show(<CircleRoster circle={{ ...circle, roster: [] }} role="tutor" />);
    expect(screen.getByText('No one yet.')).toBeTruthy();
  });

  test('only those with a progress count link to a progress page; others are counted', () => {
    show(<CircleRoster circle={circle} role="participant" />);
    const links = screen.getAllByRole('link');
    expect(links.map(l => l.getAttribute('href'))).toEqual(['/people/a']);
    expect(within(links[0]).getByText('1 of 2 ›')).toBeTruthy();
    expect(screen.getByText('not in the cluster’s records yet')).toBeTruthy();
    expect(screen.getByText('And 2 others on the circle you can’t see by name.')).toBeTruthy();
    expect(screen.getByText(/Beside each name/)).toBeTruthy();
  });

  test('without any progress to show, the roster has no explanation of it', () => {
    show(<CircleRoster circle={{ ...circle, roster: circle.roster.map(r => ({ ...r, studiedCount: null })) }} role="participant" />);
    expect(screen.queryByText(/Beside each name/)).toBeNull();
  });

  test('someone SRP does not have yet gets a red dot; a possible match also gets a chip and counts once', () => {
    const roster = [m('Ana', 'a', 1), m('Nia New', 'n', 0), m('Ben Sample', 'b', 1), m('Ben Sample', 'b2', 0)];
    roster[1] = { ...roster[1], inSrp: false };
    roster[3] = { ...roster[3], attendeeKey: 'k-Ben-here', inSrp: false, possibleMatch: true };
    show(<><CircleCovers circle={{ ...circle, roster }} /><CircleRoster circle={{ ...circle, roster }} role="participant" /></>);
    const links = screen.getAllByRole('link');
    const dots = (i: number) => within(links[i]).queryAllByRole('img', { name: 'Not linked to SRP yet' });
    expect(links.map((_, i) => dots(i).length)).toEqual([0, 1, 0, 1]);
    expect(dots(1)[0].getAttribute('title')).toBe('Not linked to SRP yet');
    const chip = within(links[3]).getByText('Possible match');
    expect(chip.getAttribute('title')).toBe('Same name and role as someone SRP lists on this circle');
    expect(within(links[2]).queryByText('Possible match')).toBeNull();
    expect(screen.getByText(/3 participants/)).toBeTruthy();
  });

  test('an ended circle\'s top line (#135) and facts (#103, cn #704): its own dates and state, place, tutors and "N of M completed"; who completed', () => {
    const ended: Circle = {
      ...circle, completed: true, canRecord: false,
      summary: { ...circle.summary, completed: true, startedOn: '2026-02-08', completedOn: '2026-11-30', participantsCompleted: 1, participantsOnLastBook: 2,
        tutors: [{ individualId: 't', displayName: 'Tia Tutor', account: 'hasAccount', inSrp: true }] },
      roster: [m('Tia Tutor', 't', null, 'tutor'), { ...m('Ana', 'a', 4), completed: true }, { ...m('Ben', 'b', 2), completed: false }],
    };
    show(<><CircleCovers circle={ended} /><CircleRoster circle={ended} role="participant" /></>);
    expect(screen.getByText('Feb 8, 2026 – ✓ Completed Nov 30, 2026')).toBeTruthy();
    expect(screen.getByText('Nucleus A · Tutor: Tia Tutor')).toBeTruthy();
    expect(screen.getByText('1 of 2 completed')).toBeTruthy();
    const [ana, ben] = screen.getAllByRole('link');
    expect(within(ana).getByText('completed').className).toContain('text-[#276749]');
    expect(within(ben).getByText('not completed').className).toContain('text-[#718096]');
    cleanup();
    // Suspended: "Suspended", and no count or marks, as no one completes it.
    const stopped = { ...ended, suspended: true, summary: { ...ended.summary, suspended: true, participantsCompleted: 0 } };
    show(<><CircleCovers circle={stopped} /><CircleRoster circle={stopped} role="participant" /></>);
    expect(screen.getByText('Feb 8, 2026 – Suspended Nov 30, 2026')).toBeTruthy();
    expect(screen.getByText('Nucleus A · Tutor: Tia Tutor')).toBeTruthy();
    expect(screen.queryByText(/of 2 completed|^completed$|not completed/)).toBeNull();
    cleanup();
    // SRP holds its end only to the month (cn #657): shown so.
    const monthly = { ...ended, summary: { ...ended.summary, completedOnPrecision: 'MONTH' as const } };
    show(<CircleCovers circle={monthly} />);
    expect(screen.getByText('Feb 8, 2026 – ✓ Completed Nov 2026')).toBeTruthy();
    cleanup();
    // Open: no count, no marks.
    show(<><CircleCovers circle={circle} /><CircleRoster circle={circle} role="participant" /></>);
    expect(screen.queryByText(/completed/)).toBeNull();
  });

  test('only gatherings with a note are listed, closed to their first line', () => {
    const { container } = show(<GatheringNotes circle={circle} />);
    const details = container.querySelectorAll('details');
    expect(details).toHaveLength(1);
    expect(details[0].open).toBe(false);
    expect(within(details[0]).getByText('First line')).toBeTruthy();
    fireEvent.click(details[0].querySelector('summary')!);
    expect(within(details[0]).getByRole('link').getAttribute('href')).toBe('/circles/c/gatherings/g1');
  });

  test('an ended circle (#101): a note the caller may not open has no link; no Gatherings card without them', () => {
    const ended = { ...circle, completed: true, canRecord: false, gatherings: [], gatheringNotes: [{ gatheringId: null, date: '2026-12-01', note: 'Kept' }] };
    const { container } = show(<GatheringNotes circle={ended} />);
    fireEvent.click(container.querySelector('summary')!);
    expect(within(container.querySelector('details')!).getAllByText('Kept').length).toBeGreaterThan(0);
    expect(screen.queryByRole('link')).toBeNull();
    cleanup();
    const { container: none } = show(<CircleGatherings circle={ended} />);
    expect(none.textContent).toBe('');
    cleanup();
    // In its 30 days, or for a coordinator: its gatherings, as on an open circle.
    show(<CircleGatherings circle={{ ...circle, completed: true, canRecord: false }} />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Gatherings');
  });

  test('"+ Add" on the Gatherings card records a gathering, only for those who can record', () => {
    show(<CircleGatherings circle={circle} />);
    const add = screen.getByRole('link', { name: 'Record a gathering' });
    expect(add.textContent).toBe('+ Add');
    expect(add.getAttribute('href')).toBe('/circles/c/gatherings/new');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Gatherings');
    cleanup();
    show(<CircleGatherings circle={{ ...circle, canRecord: false }} />);
    expect(screen.queryByRole('link', { name: 'Record a gathering' })).toBeNull();
    expect(screen.queryByText('+ Add')).toBeNull();
  });
});
