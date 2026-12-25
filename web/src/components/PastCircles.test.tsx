// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';
import messages from '../../messages/en.json';
import type { MyStudyBook, MyStudyCircle, MyStudySection } from '@/lib/clusterNotebook/types';
import { BookHistory, StudiedWhen } from './MyStudy';
import PastCircles, { pastCircles } from './PastCircles';

const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">{ui}</NextIntlClientProvider>);
afterEach(cleanup);

const circle = (id: string, more: Partial<MyStudyCircle> = {}): MyStudyCircle => ({
  id, title: id, completed: true, book: { key: '1', number: 1, title: 'Reflections' }, unitNumber: null, place: 'Northside', placeId: 'n',
  startedOn: '2025-02-02', tutors: [], participantCount: 3, sectionsDone: 0, sectionTotal: 0, lastGatheringOn: null, role: 'tutor', current: false,
  completedOn: '2025-05-18', startedOnPrecision: null, completedOnPrecision: null, participantsCompleted: 6, participantsOnLastBook: 8, ...more,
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
    expect(within(linden).getByText(/^Northside · Feb 2, 2025 – May 18, 2025/)).toBeTruthy();
    expect(within(linden).getByText('6 of 8 completed')).toBeTruthy();
    // No end date in SRP: said, never made up; no counts: no count line.
    expect(within(aspen).getByText(/^Northside · Started Feb 2, 2025 · date not recorded/)).toBeTruthy();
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
    show(<StudiedWhen section={section({ record: { circleTitle: 'Linden Book 3', role: 'tutor', endedOn: '2025-05-18', endedOnPrecision: null } })} />);
    expect(screen.getByText('Tutored in Linden Book 3, May 18, 2025 · from SRP’s records')).toBeTruthy();
    cleanup();
    show(<StudiedWhen section={section({ record: { circleTitle: 'Aspen', role: 'participant', endedOn: null, endedOnPrecision: null } })} />);
    expect(screen.getByText('Studied in Aspen, date not recorded · from SRP’s records')).toBeTruthy();
    cleanup();
    show(<StudiedWhen section={section({})} />);
    expect(screen.getByText('Studied, from SRP’s records')).toBeTruthy();
    cleanup();
    show(<StudiedWhen section={section({ studied: false, fromRecords: false })} />);
    expect(screen.getByText('Not studied yet.')).toBeTruthy();
  });
});

describe("a book's circles and records in one list (#72 A2)", () => {
  test('activity-ui rows: role and place, the book and dates, a tutor\'s count, the source; a circle opens; not completed is grey', () => {
    const book: MyStudyBook = { book: { key: '1', number: 1, title: 'Reflections' }, sections: [], records: [
      { circleId: 'linden', circleTitle: 'Linden', role: 'tutor', completed: true, endedOn: '2025-05-18', endedOnPrecision: null, source: 'roster', unitNumber: null },
      { circleId: null, circleTitle: null, role: 'participant', completed: false, endedOn: null, endedOnPrecision: null, source: 'keptHere', unitNumber: null },
    ] };
    show(<BookHistory circles={[circle('linden')]} book={book} />);
    const [linden, unseen] = screen.getAllByRole('listitem');
    expect(linden.textContent).toBe('🎓Facilitator · linden, NorthsideBook 1 · Reflections · Feb 2, 2025 → May 18, 2025 (completed)6 of 8 completedfrom SRP’s records');
    expect(within(linden).getByRole('link').getAttribute('href')).toBe('/study/circles/linden');
    expect(unseen.textContent).toBe('📖Participant · Study circleBook 1 · Reflectionskept here only, not in SRP');
    expect(within(unseen).queryByRole('link')).toBeNull();
    expect((unseen.firstElementChild as HTMLElement).style.color).toBe('rgb(113, 128, 150)');
  });

  test('none: says so', () => {
    show(<BookHistory circles={[]} book={{ book: { key: '1', number: 1, title: 'R' }, sections: [], records: [] }} />);
    expect(screen.getByText('None of your circles is for this book.')).toBeTruthy();
  });
});

describe('dates as precisely as SRP holds them (cn #657)', () => {
  test('a month is "May 2025", a year "2025", never a day; null shows the date as it is', () => {
    show(<PastCircles circles={[circle('Linden', { completedOn: '2025-05-01', completedOnPrecision: 'MONTH', startedOnPrecision: 'YEAR' })]} />);
    fireEvent.click(screen.getByRole('button', { name: /^Circles I tutored before/ }));
    expect(screen.getByText(/^Northside · 2025 – May 2025/)).toBeTruthy();
    cleanup();
    const section: MyStudySection = { id: 's', unitNumber: 1, unitTitle: null, number: 1, retired: false, studied: true, occasions: [], fromRecords: true,
      record: { circleTitle: 'Linden', role: 'tutor', endedOn: '2025-05-01', endedOnPrecision: 'MONTH' } };
    show(<StudiedWhen section={section} />);
    expect(screen.getByText('Tutored in Linden, May 2025 · from SRP’s records')).toBeTruthy();
  });

  test("a book's row: one precision for both dates, the coarser, so neither shows a day SRP doesn't have", () => {
    const book: MyStudyBook = { book: { key: '1', number: 1, title: 'R' }, sections: [], records: [
      { circleId: 'linden', circleTitle: 'Linden', role: 'tutor', completed: true, endedOn: '2025-05-01', endedOnPrecision: 'MONTH', source: 'roster', unitNumber: null },
    ] };
    show(<BookHistory circles={[circle('linden')]} book={book} />);
    expect(screen.getByRole('listitem').textContent).toContain('Feb 2025 → May 2025 (completed)');
  });
});
