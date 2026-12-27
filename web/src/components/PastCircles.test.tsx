// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';
import messages from '../../messages/en.json';
import type { MyStudyBook, MyStudyCircle, MyStudySection, StudyRecord } from '@/lib/clusterNotebook/types';
import { AllBooks, BookHistory, BookSections, StudiedWhen, TutoredWhen } from './MyStudy';
import PastCircles, { pastCircles } from './PastCircles';
import SectionNotes from './SectionNotes';

const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">{ui}</NextIntlClientProvider>);
afterEach(cleanup);

const circle = (id: string, more: Partial<MyStudyCircle> = {}): MyStudyCircle => ({
  id, title: id, completed: true, suspended: false, book: { key: '1', number: 1, title: 'Reflections' }, unitNumber: null, place: 'Northside', placeId: 'n',
  startedOn: '2025-02-02', tutors: [], participantCount: 3, sectionsDone: 0, sectionTotal: 0, lastGatheringOn: null, role: 'tutor', current: false,
  completedOn: '2025-05-18', startedOnPrecision: null, completedOnPrecision: null, participantsCompleted: 6, participantsOnLastBook: 8, joinedOn: null, joinedHow: null, leftOn: null, leftHow: null, ...more,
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
    expect(linden.getAttribute('href')).toBe('/circles/Linden%20Book%203');
    expect(within(linden).getByText(/^Northside · Feb 2, 2025 – May 18, 2025/)).toBeTruthy();
    expect(within(linden).getByText('6 of 8 completed')).toBeTruthy();
    // No end date in SRP: said, never made up; no counts: no count line.
    expect(within(aspen).getByText(/^Northside · Started Feb 2, 2025 · date not recorded/)).toBeTruthy();
    expect(within(aspen).queryByText(/completed$/)).toBeNull();
  });

  test('a suspended one (#103): "Suspended" after its dates, and no count, as no one completes it', () => {
    show(<PastCircles circles={[circle('Maple Book 1', { suspended: true, participantsCompleted: 0 })]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Circles I tutored before (1)' }));
    const maple = screen.getByRole('link');
    expect(within(maple).getByText(/^Northside · Feb 2, 2025 – May 18, 2025 · Suspended/)).toBeTruthy();
    expect(within(maple).queryByText(/completed$/)).toBeNull();
  });

  test('none: no card', () => {
    show(<PastCircles circles={[circle('open', { completed: false })]} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

// A record of the book that counts a section (cn #715): its circle, role and end date.
const rec = (circleTitle: string | null, role: StudyRecord['role'], endedOn: string | null, more: Partial<StudyRecord> = {}): StudyRecord => ({
  circleId: circleTitle && circleTitle.toLowerCase(), circleTitle, role, completed: true, endedOn, endedOnPrecision: null, source: circleTitle ? 'roster' : 'srpActivity',
  unitNumber: null, studyItem: null, localityName: null, status: null, sectionIds: ['s'], ...more,
});

describe('a section counted by a completed book, with no gathering (#72; owner\'s Q38: no word of SRP)', () => {
  const section = (more: Partial<MyStudySection>): MyStudySection =>
    ({ id: 's', unitNumber: 1, unitTitle: null, number: 1, retired: false, studied: true, occasions: [], facilitated: false, facilitatedFromRecords: false, fromRecords: true, records: [], ...more });

  test('reads as any study, with the circle and its end date when the record has them; else "Study recorded without dates" (#117)', () => {
    // A book they tutored: under "As a tutor" (#87); "As a participant" says tutoring it counts.
    const tutored = section({ facilitated: true, facilitatedFromRecords: true, records: [rec('Linden Book 3', 'tutor', '2025-05-18')] });
    show(<><StudiedWhen section={tutored} /><TutoredWhen bookKey="2" section={tutored} /></>);
    expect(screen.getByText('Tutored in Linden Book 3, May 18, 2025')).toBeTruthy();
    expect(screen.getByText('Counted as studied by tutoring it.')).toBeTruthy();
    cleanup();
    show(<StudiedWhen section={section({ records: [rec('Aspen', 'participant', null)] })} />);
    expect(screen.getByText('Studied in Aspen, date not recorded')).toBeTruthy();
    cleanup();
    // No circle: its date alone, or just "Studied" (#111).
    show(<StudiedWhen section={section({ records: [rec(null, 'participant', '2023-06-01', { endedOnPrecision: 'MONTH' })] })} />);
    expect(screen.getByText('Studied, Jun 2023')).toBeTruthy();
    cleanup();
    show(<StudiedWhen section={section({ records: [rec(null, 'participant', null)] })} />);
    expect(screen.getByText('Study recorded without dates')).toBeTruthy();
    cleanup();
    show(<TutoredWhen bookKey="2" section={section({ records: [rec(null, 'tutor', null)] })} />);
    expect(screen.getByText('Tutoring recorded without dates')).toBeTruthy();
    cleanup();
    show(<StudiedWhen section={section({ studied: false, fromRecords: false })} />);
    expect(screen.getByText('Not studied yet.')).toBeTruthy();
  });
});

describe("a book's circles and records in one list (#72 A2)", () => {
  test('a suspended circle a tutor tutored (#103): reads "(suspended)", with no "N of M completed"', () => {
    const book: MyStudyBook = { book: { key: '1', number: 1, title: 'Reflections' }, sections: [], records: [] };
    show(<BookHistory circles={[circle('maple', { suspended: true, participantsCompleted: 0 })]} book={book} />);
    expect(screen.getByRole('listitem').textContent).toMatch(/Feb 2, 2025 → May 18, 2025 \(suspended\)$/);
    cleanup();
  });

  test('activity-ui rows: role and place, the book and dates, a tutor\'s count, the source; a circle opens; not completed is grey', () => {
    const book: MyStudyBook = { book: { key: '1', number: 1, title: 'Reflections' }, sections: [], records: [
      { circleId: 'linden', circleTitle: 'Linden', role: 'tutor', completed: true, endedOn: '2025-05-18', endedOnPrecision: null, source: 'roster', unitNumber: null, studyItem: null, localityName: null, status: null, sectionIds: [] },
      { circleId: null, circleTitle: null, role: 'participant', completed: false, endedOn: null, endedOnPrecision: null, source: 'keptHere', unitNumber: null, studyItem: null, localityName: null, status: null, sectionIds: [] },
    ] };
    show(<BookHistory circles={[circle('linden')]} book={book} />);
    const [linden, unseen] = screen.getAllByRole('listitem');
    expect(linden.textContent).toBe('🎓Facilitator · linden, NorthsideBook 1 · Reflections · Feb 2, 2025 → May 18, 2025 (completed)6 of 8 completed');
    // It opens (#87) to that circle's sections and a link to the circle.
    fireEvent.click(within(linden).getByRole('button', { name: 'Facilitator · linden, Northside' }));
    expect(within(linden).getByRole('link', { name: 'Open linden ›' }).getAttribute('href')).toBe('/circles/linden?from=study&book=1');
    expect(unseen.textContent).toBe('📖Participant · Study circleBook 1 · Reflectionskept here only, not in SRP');
    expect(within(unseen).queryByRole('button')).toBeNull();
    expect((unseen.firstElementChild as HTMLElement).style.color).toBe('rgb(113, 128, 150)');
    cleanup();
    // One they took part in keeps their own view (#101).
    show(<BookHistory circles={[circle('willow', { role: 'participant' })]} book={book} />);
    fireEvent.click(screen.getByRole('button', { name: /^Participant/ }));
    expect(screen.getByRole('link', { name: 'Open willow ›' }).getAttribute('href')).toBe('/study/circles/willow');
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
    const section: MyStudySection = { id: 's', unitNumber: 1, unitTitle: null, number: 1, retired: false, studied: true, occasions: [], fromRecords: true, facilitated: true, facilitatedFromRecords: true,
      records: [rec('Linden', 'tutor', '2025-05-01', { endedOnPrecision: 'MONTH' })] };
    show(<TutoredWhen bookKey="2" section={section} />);
    expect(screen.getByText('Tutored in Linden, May 2025')).toBeTruthy();
  });

  test("a book's row: each date as precisely as SRP holds it (activity-ui #36)", () => {
    const book: MyStudyBook = { book: { key: '1', number: 1, title: 'R' }, sections: [], records: [
      { circleId: 'linden', circleTitle: 'Linden', role: 'tutor', completed: true, endedOn: '2025-05-01', endedOnPrecision: 'MONTH', source: 'roster', unitNumber: null, studyItem: null, localityName: null, status: null, sectionIds: [] },
    ] };
    show(<BookHistory circles={[circle('linden')]} book={book} />);
    expect(screen.getByRole('listitem').textContent).toContain('Feb 2, 2025 → May 2025 (completed)');
  });
});

test("a book's sections counted with no gathering look like any studied, with no word of SRP (owner's Q38)", () => {
  const sec = (n: number, fromRecords: boolean): MyStudySection =>
    ({ id: `s${n}`, unitNumber: 1, unitTitle: null, number: n, retired: false, studied: true, occasions: [], fromRecords, records: [], facilitated: false, facilitatedFromRecords: false });
  show(<BookSections book={{ book: { key: '1', number: 1, title: 'R' }, sections: [sec(1, true), sec(2, false)], records: [] }} notes={[]} />);
  expect(screen.getByText(/2 of 2/)).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/SRP/);
});

describe('their own SRP record (Q35 C), with no word of SRP (Q38)', () => {
  const srp = (more: Partial<StudyRecord>): StudyRecord => ({
    circleId: null, circleTitle: null, role: 'participant', completed: true, endedOn: null, endedOnPrecision: null, source: 'srpActivity',
    unitNumber: null, studyItem: 'Book 1', localityName: null, status: null, sectionIds: [], ...more,
  });

  test("in a book's list: its locality as the place, its date as precise as SRP's, no link and no note", () => {
    const book: MyStudyBook = { book: { key: '1', number: 1, title: 'Reflections' }, sections: [], records: [
      srp({ localityName: 'Riverbend', endedOn: '2023-06-01', endedOnPrecision: 'MONTH' }), srp({ source: 'srpBook', endedOn: '2022-01-01', endedOnPrecision: 'YEAR' }),
    ] };
    show(<BookHistory circles={[]} book={book} />);
    const [activity, own] = screen.getAllByRole('listitem');
    expect(activity.textContent).toBe('📖Participant · Study circle, RiverbendBook 1 · Reflections · start date not recorded, ended Jun 2023 (completed)');
    expect(own.textContent).toBe('📖Participant · Study circleBook 1 · Reflections · start date not recorded, ended 2022 (completed)');
    expect(screen.queryByRole('link')).toBeNull();
    expect(document.body.textContent).not.toMatch(/SRP/);
  });

  test('an unfinished one opens to the sections cluster-notebook says it counts (#105, cn #709/#711); one counting none opens nothing', () => {
    const sec = (n: number): MyStudySection =>
      ({ id: `s${n}`, unitNumber: 1, unitTitle: null, number: n, retired: false, studied: n <= 5, occasions: [], fromRecords: n <= 5, records: [], facilitated: false, facilitatedFromRecords: false });
    const book: MyStudyBook = { book: { key: '1', number: 1, title: 'Reflections' }, sections: [1, 2, 3, 4, 5, 6, 7].map(sec), records: [
      srp({ localityName: 'Riverbend', completed: false, endedOn: '2024-11-01', endedOnPrecision: 'MONTH', sectionIds: ['s1', 's2', 's3', 's4', 's5'] }),
      srp({ localityName: 'Hilltop', completed: false }),
    ] };
    show(<BookHistory circles={[]} book={book} />);
    const [counted, none] = screen.getAllByRole('listitem');
    fireEvent.click(within(counted).getByRole('button'));
    expect(within(counted).getAllByRole('link').map(l => l.textContent)).toEqual(['1', '2', '3', '4', '5']);
    expect(within(none).queryByRole('button')).toBeNull();
  });

  test('what matches no book: a quiet row under the squares, by its own name, with no heading of its own; it opens nothing', () => {
    const study = { circles: [], notes: [], books: [], unmatched: [
      srp({ studyItem: 'Book 7 (pilot edition)', endedOn: '2019-01-01', endedOnPrecision: 'YEAR' }), srp({ studyItem: 'Spiritual Empowerment', completed: false }),
      srp({ studyItem: 'Undated', source: 'srpBook' }),
      srp({ studyItem: 'Book 8', source: 'srpBook', role: 'tutor', completed: false, status: 'IN_PROGRESS' }),
    ] };
    show(<AllBooks study={study} />);
    expect(screen.getByText('Book 7 (pilot edition)').nextSibling?.textContent).toBe('completed 2019');
    expect(screen.getByText('Spiritual Empowerment').nextSibling?.textContent).toBe('not completed');
    expect(screen.getByText('Undated').nextSibling?.textContent).toBe('completed');
    expect(screen.getByText('Book 8').nextSibling?.textContent).toBe('Facilitating now');
    expect(screen.getAllByRole('heading').map(h => h.textContent)).toEqual(['All books']);
    expect(screen.queryByRole('link')).toBeNull();
  });
});

test("left a circle that still goes on: its start, then \"· left\" (activity-ui #38)", () => {
  show(<BookHistory circles={[circle('grade-2', { completed: false, completedOn: null, current: false, startedOn: '2026-09-05' })]}
    book={{ book: { key: '1', number: 1, title: 'R' }, sections: [], records: [] }} />);
  expect(screen.getByRole('listitem').textContent).toContain('Sep 5, 2026 · left');
});

describe("the person's own dates on a circle row (#92, cn #693)", () => {
  const row = (more: Partial<MyStudyCircle>) => {
    show(<BookHistory circles={[circle('c', { completed: false, completedOn: null, startedOn: '2026-08-01', ...more })]}
      book={{ book: { key: '1', number: 1, title: 'R' }, sections: [], records: [] }} />);
    return screen.getByRole('listitem').textContent;
  };

  test('when they joined, in place of the circle\'s start; "about" when first seen in a read of SRP', () => {
    expect(row({ current: true, joinedOn: '2026-10-20', joinedHow: 'APP' })).toContain('Oct 20, 2026 → now');
    cleanup();
    expect(row({ current: true, joinedOn: '2026-12-05', joinedHow: 'SRP_READ' })).toContain('about Dec 5, 2026 → now');
  });

  test('left a circle still going: when they joined and when they stopped, then "· left"', () => {
    expect(row({ current: false, joinedOn: '2026-09-05', joinedHow: 'SRP_READ', leftOn: '2026-11-03', leftHow: 'SRP_READ' }))
      .toContain('about Sep 5, 2026 → about Nov 3, 2026 · left');
    cleanup();
    expect(row({ current: false, leftOn: '2026-11-03', leftHow: 'APP' })).toContain('Aug 1, 2026 → Nov 3, 2026 · left');
  });

  test('with none of their own, what was shown before', () => {
    expect(row({ current: true })).toContain('Aug 1, 2026 → now');
    cleanup();
    expect(row({ current: false })).toContain('Aug 1, 2026 · left');
  });
});

describe('a book history circle row (#94)', () => {
  const book: MyStudyBook = { book: { key: '1', number: 1, title: 'R' }, sections: [], records: [] };

  test('its place once, when the title already names it', () => {
    show(<BookHistory circles={[circle('c', { title: 'Book 1, Chapelboro - 12', place: 'Chapelboro - 12', role: 'tutor' })]} book={book} />);
    const title = screen.getByRole('button', { name: /Facilitator/ }).textContent;
    expect(title).toBe('Facilitator · Book 1, Chapelboro - 12');
    cleanup();
    show(<BookHistory circles={[circle('c', { title: 'Maple', place: 'Northside' })]} book={book} />);
    expect(screen.getByRole('button', { name: /Maple/ }).textContent).toContain('Maple, Northside');
  });

  test('a whole book\'s row heads each unit, numbered as the Sections card numbers them (#109)', () => {
    const sec = (unitNumber: number, n: number) => ({ id: `${unitNumber}-${n}`, unitNumber, unitTitle: null, number: n, retired: false, studied: false, fromRecords: false, facilitated: false, facilitatedFromRecords: false, occasions: [], records: [] });
    show(<BookHistory circles={[circle('c', { unitNumber: null })]} book={{ ...book, sections: [sec(1, 1), sec(1, 2), sec(2, 1)] }} />);
    fireEvent.click(screen.getByRole('button', { expanded: false }));
    expect(screen.getAllByRole('heading', { level: 4 }).map(h => h.textContent)).toEqual(['Unit 1', 'Unit 2']);
    expect(screen.getAllByRole('group').map(g => within(g).getAllByRole('link').map(a => a.textContent))).toEqual([['1', '2'], ['1']]);
  });

  test('opened with no sections for them: the circle\'s grid, all blank, above the link', () => {
    const withSections: MyStudyBook = { ...book, sections: [1, 2].map(n => ({ id: `1-${n}`, unitNumber: 1, unitTitle: null, number: n, retired: false, studied: false, fromRecords: false, facilitated: false, facilitatedFromRecords: false, occasions: [], records: [] })) };
    show(<BookHistory circles={[circle('c', { role: 'tutor', unitNumber: 1 })]} book={withSections} />);
    fireEvent.click(screen.getByRole('button', { expanded: false }));
    const grid = screen.getByRole('group');
    expect(within(grid).getAllByRole('link').map(a => a.textContent)).toEqual(['1', '2']);
    expect(grid.querySelector('.cell-on')).toBeNull();
    expect(screen.getByRole('link', { name: /^Open / })).toBeTruthy();
  });
});

describe('a section\'s page: every time studied and tutored, one Notes list (#111, owner\'s Q56)', () => {
  const occasion = (circleId: string, date: string, role: 'tutor' | 'participant', note: string | null = null) =>
    ({ date, circleId, circleTitle: circleId.toUpperCase(), tutorNames: [], role, gatheringId: `g-${circleId}-${date}`, note });
  const section: MyStudySection = {
    id: 's', unitNumber: 1, unitTitle: null, number: 1, retired: false, studied: true, fromRecords: false, facilitated: true, facilitatedFromRecords: true,
    occasions: [occasion('camp', '2026-06-13', 'participant'), occasion('oak', '2026-12-13', 'tutor', 'Went slowly.')],
    records: [rec('Willow', 'participant', '2025-07-20'), rec('Birch', 'tutor', '2024-03-01', { endedOnPrecision: 'MONTH' }), rec(null, 'participant', null)],
  };

  test('each kind newest first, gatherings and records together, undated last; the circle it came from marked', () => {
    show(<><StudiedWhen section={section} bookKey="1" fromCircle="willow" /><TutoredWhen section={section} bookKey="1" fromCircle="willow" /></>);
    const [participant, tutor] = [...document.querySelectorAll('section')];
    expect([...participant.querySelectorAll('p')].map(p => p.textContent)).toEqual([
      'Studied in CAMP, Sat, Jun 13, 2026', 'Studied in Willow, Jul 20, 2025this circle', 'Study recorded without dates',
    ]);
    // Tutored in a circle kept only in SRP (a record) and one with gatherings; their notes are under Notes.
    expect([...tutor.querySelectorAll('p')].map(p => p.textContent)).toEqual(['Tutored in OAK, Sun, Dec 13, 2026', 'Tutored in Birch, Mar 2024']);
    expect(screen.getAllByText('this circle')).toHaveLength(1);
    expect(screen.queryByText('Went slowly.')).toBeNull();
  });

  test('one Notes list: gathering notes and notes about them, newest first, each with its kind, day and circle', () => {
    const notes = [{ id: 'n1', authorName: 'Lee', createdAt: '2026-12-20T15:00:00Z', circleTitle: null, section: null, text: 'Asked good questions.' }];
    show(<SectionNotes section={section} notes={notes} />);
    const items = [...document.querySelectorAll('section > div')].map(d => d.textContent);
    expect(items[0]).toContain('Asked good questions.');
    expect(items[1]).toBe('Gathering note · Sun, Dec 13, 2026 · OAKWent slowly.');
  });
});

describe('an open circle they are on now that covers the section (#115, owner\'s Q58)', () => {
  const open = (id: string, more: Partial<MyStudyCircle> = {}): MyStudyCircle => ({
    id, title: id.toUpperCase(), completed: false, suspended: false, book: { key: '10', number: 10, title: 'T' }, unitNumber: 3, place: 'P', placeId: 'p',
    startedOn: '2026-03-01', tutors: [], participantCount: 0, sectionsDone: 0, sectionTotal: 0, lastGatheringOn: null, role: 'participant', current: true,
    completedOn: null, startedOnPrecision: 'MONTH', completedOnPrecision: null, participantsCompleted: null, participantsOnLastBook: null,
    joinedOn: null, joinedHow: null, leftOn: null, leftHow: null, ...more,
  });
  const section: MyStudySection = {
    id: 's', unitNumber: 3, unitTitle: null, number: 3, retired: false, studied: true, fromRecords: true, facilitated: false, facilitatedFromRecords: false,
    occasions: [], records: [rec('Old', 'participant', '2024-05-01', { endedOnPrecision: 'MONTH' })],
  };
  const circles = [
    open('now'), open('ticked'), open('whole', { unitNumber: null, startedOn: null }), open('u2', { unitNumber: 2 }), open('other', { book: { key: '9', number: 9, title: 'T' } }),
    open('left', { current: false }), open('done', { completed: true }), open('stopped', { completed: true, suspended: true }), open('mine', { role: 'tutor' }),
  ];
  const ticked = { ...section, occasions: [{ date: '2026-04-02', circleId: 'ticked', circleTitle: 'TICKED', tutorNames: [], role: 'participant' as const, gatheringId: 'g', note: null }] };

  test('"Studying now in …, since …" first, unless a gathering there has them at it; only open ones covering it, of this book', () => {
    show(<StudiedWhen section={ticked} bookKey="10" circles={circles} fromCircle="now" />);
    expect([...document.querySelectorAll('section p')].map(p => p.textContent)).toEqual([
      'Studying now in NOW, since Mar 2026this circle', 'Studying now in WHOLE', 'Studied in TICKED, Thu, Apr 2, 2026', 'Studied in Old, May 2024',
    ]);
  });

  test('"Tutoring now in …" as a tutor; it counts nothing, so with nothing else, the same empty words go with it', () => {
    show(<TutoredWhen section={section} bookKey="10" circles={circles} />);
    expect([...document.querySelectorAll('section p')].map(p => p.textContent)).toEqual(['Tutoring now in MINE, since Mar 2026']);
    cleanup();
    show(<StudiedWhen section={{ ...section, records: [], studied: false, fromRecords: false }} bookKey="10" circles={[open('now')]} />);
    expect([...document.querySelectorAll('section p')].map(p => p.textContent)).toEqual(['Studying now in NOW, since Mar 2026']);
  });
});
