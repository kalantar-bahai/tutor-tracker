// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';
import messages from '../../messages/en.json';
import type { MyStudyCircle, MyStudySection } from '@/lib/clusterNotebook/types';
import { StudiedWhen } from './MyStudy';
import PastCircles, { pastCircles } from './PastCircles';

const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">{ui}</NextIntlClientProvider>);
afterEach(cleanup);

const circle = (id: string, more: Partial<MyStudyCircle> = {}): MyStudyCircle => ({
  id, title: id, completed: true, book: { key: '1', number: 1, title: 'Reflections' }, unitNumber: null, place: 'Northside', placeId: 'n',
  startedOn: '2025-02-02', tutors: [], participantCount: 3, sectionsDone: 0, sectionTotal: 0, lastGatheringOn: null, role: 'tutor', current: false,
  completedOn: '2025-05-18', participantsCompleted: 6, participantsOnLastBook: 8, ...more,
});

describe('circles I tutored before (#72)', () => {
  test('only completed circles they tutored, the latest ended first, those with no end date last', () => {
    const list = [
      circle('open', { completed: false, completedOn: null }), circle('studied', { role: 'participant' }), circle('older', { completedOn: '2024-01-01' }),
      circle('undated', { completedOn: null }), circle('latest'),
    ];
    expect(pastCircles(list).map(c => c.id)).toEqual(['latest', 'older', 'undated']);
  });

  test('closed at first; open, each row has its place and dates, "6 of 8 completed", and opens the finished circle', () => {
    show(<PastCircles circles={[circle('Linden Book 3'), circle('Aspen Book 1', { completedOn: null, participantsOnLastBook: null, participantsCompleted: null })]} />);
    const toggle = screen.getByRole('button', { name: 'Circles I tutored before (2)' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const [linden, aspen] = screen.getAllByRole('link');
    expect(linden.getAttribute('href')).toBe('/study/circles/Linden%20Book%203?from=circles');
    expect(within(linden).getByText(/^Northside · Sun, Feb 2, 2025 – Sun, May 18, 2025/)).toBeTruthy();
    expect(within(linden).getByText('6 of 8 completed')).toBeTruthy();
    // No end date in SRP: said, never made up; no counts: no count line.
    expect(within(aspen).getByText(/^Northside · Started Sun, Feb 2, 2025 · date not recorded/)).toBeTruthy();
    expect(within(aspen).queryByText(/completed$/)).toBeNull();
  });

  test('none: no card', () => {
    show(<PastCircles circles={[circle('open', { completed: false })]} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('a section counted from SRP\'s records (#72)', () => {
  const section = (more: Partial<MyStudySection>): MyStudySection =>
    ({ id: 's', unitNumber: 1, unitTitle: null, number: 1, retired: false, studied: true, occasions: [], fromRecords: true, record: null, ...more });

  test('names the circle and its end date when the record has them; else says only where it comes from', () => {
    show(<StudiedWhen section={section({ record: { circleTitle: 'Linden Book 3', role: 'tutor', endedOn: '2025-05-18' } })} />);
    expect(screen.getByText('Tutored in Linden Book 3, Sun, May 18, 2025 · from SRP’s records')).toBeTruthy();
    cleanup();
    show(<StudiedWhen section={section({ record: { circleTitle: 'Aspen', role: 'participant', endedOn: null } })} />);
    expect(screen.getByText('Studied in Aspen, date not recorded · from SRP’s records')).toBeTruthy();
    cleanup();
    show(<StudiedWhen section={section({})} />);
    expect(screen.getByText('Studied, from SRP’s records')).toBeTruthy();
    cleanup();
    show(<StudiedWhen section={section({ studied: false, fromRecords: false })} />);
    expect(screen.getByText('Not studied yet.')).toBeTruthy();
  });
});
