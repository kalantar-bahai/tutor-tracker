import { activityDatesText } from '@kalantar-bahai/activity-ui';
import { expect, test } from 'vitest';
import type { BookRef, MyStudyBook, MyStudyCircle, StudyRecord } from './clusterNotebook/types';
import { bookHistory, bookLabel, circleRecord, circleSections, circlesFor, countOf, nowOn, recordFacts, recordSections } from './myStudy';

const book = (key: string, number = Number.parseInt(key, 10)): BookRef => ({ key, number, title: `Title ${key}` });
const studyBook = (key: string, studied: boolean[]): MyStudyBook => ({
  book: book(key), records: [],
  sections: studied.map((s, i) => ({ id: `${key}-${i}`, unitNumber: 1, unitTitle: null, number: i + 1, retired: false, studied: s, occasions: [], facilitated: false, facilitatedFromRecords: false, fromRecords: false, record: null })),
});
const circle = (id: string, more: Partial<MyStudyCircle> = {}): MyStudyCircle => ({
  id, title: id, completed: false, suspended: false, book: book('2'), unitNumber: null, place: 'Northside', placeId: 'n', startedOn: null, tutors: [],
  participantCount: 0, sectionsDone: 0, sectionTotal: 0, lastGatheringOn: null, role: 'participant', current: true, completedOn: null, startedOnPrecision: null, completedOnPrecision: null, participantsCompleted: null, participantsOnLastBook: null, joinedOn: null, joinedHow: null, leftOn: null, leftHow: null, ...more,
});

test('a square is labelled by the book number, a branch course as "3·1"', () => {
  expect(bookLabel(book('7'))).toBe('7');
  expect(bookLabel(book('3-BR1', 3))).toBe('3·1');
  expect(bookLabel(book('5-BR2', 5))).toBe('5·2');
});

test('a book is studied, partly studied, not started, or not set up', () => {
  expect(countOf(studyBook('1', [true, true]))).toEqual({ studied: 2, total: 2, state: 'done', percent: 100, facilitated: 0, facilitatedPercent: 0 });
  expect(countOf(studyBook('1', [true, false, false]))).toEqual({ studied: 1, total: 3, state: 'part', percent: 33, facilitated: 0, facilitatedPercent: 0 });
  expect(countOf(studyBook('1', [false]))).toEqual({ studied: 0, total: 1, state: 'none', percent: 0, facilitated: 0, facilitatedPercent: 0 });
  expect(countOf(studyBook('1', []))).toEqual({ studied: 0, total: 0, state: 'notSetUp', percent: 0, facilitated: 0, facilitatedPercent: 0 });
});

test('studying now: an open circle for the book whose roster has them now', () => {
  expect(nowOn([circle('a')], '2')).toBe('studying');
  expect(nowOn([circle('a'), circle('t', { role: 'tutor' })], '2')).toBe('tutoring');
  expect(nowOn([circle('a', { current: false })], '2')).toBeNull();
  expect(nowOn([circle('a', { completed: true })], '2')).toBeNull();
  expect(nowOn([circle('a')], '1')).toBeNull();
});

test("a book's circles, earliest start first, undated last", () => {
  const circles = [circle('later', { startedOn: '2026-08-01' }), circle('none'), circle('first', { startedOn: '2026-06-01' }), circle('other', { book: book('1') })];
  expect(circlesFor(circles, '2').map(c => c.id)).toEqual(['first', 'later', 'none']);
});

test("a book's history (#72 A2): each circle with its record, then records of circles not among them, in activity-ui's shape", () => {
  const b: MyStudyBook = {
    ...studyBook('2', []),
    records: [
      { circleId: 'camp', circleTitle: 'Camp', role: 'participant', completed: true, endedOn: '2026-06-14', endedOnPrecision: null, source: 'roster', unitNumber: 1, studyItem: null, localityName: null, status: null, sectionIds: [] },
      { circleId: 'left', circleTitle: 'Left', role: 'participant', completed: false, endedOn: null, endedOnPrecision: null, source: 'keptHere', unitNumber: null, studyItem: null, localityName: null, status: null, sectionIds: [] },
      { circleId: null, circleTitle: null, role: 'tutor', completed: true, endedOn: '2020-03-01', endedOnPrecision: null, source: 'roster', unitNumber: null, studyItem: null, localityName: null, status: null, sectionIds: [] },
    ],
  };
  const circles = [
    circle('camp', { completed: true, completedOn: '2026-06-15', startedOn: '2026-06-12', unitNumber: 1 }),
    circle('now', { startedOn: '2026-12-06', unitNumber: 3 }), circle('gone', { current: false, startedOn: '2026-12-07' }), circle('other book', { book: book('1') }),
  ];
  const item = (u: number | null) => (u === null ? 'Book 2' : `Book 2 · Unit ${u}`);
  expect(bookHistory(circles, b, item).map(e => [e.circle?.id ?? null, e.source, e.record])).toEqual([
    ['camp', 'roster', expect.objectContaining({
      left: false, activityId: 'camp', role: 'PARTICIPANT', heldAt: 'Northside', studyItem: 'Book 2 · Unit 1', studyItemTitle: 'Title 2',
      startDate: '2026-06-12', endDate: '2026-06-14', completed: true, current: false, personCompleted: true,
    })],
    ['now', null, expect.objectContaining({ studyItem: 'Book 2 · Unit 3', endDate: null, completed: false, current: true, personCompleted: null, left: false })],
    ['gone', null, expect.objectContaining({ completed: false, current: false, left: true })],
    [null, 'keptHere', expect.objectContaining({ heldAt: null, studyItem: 'Book 2', completed: true, personCompleted: false })],
    [null, 'roster', expect.objectContaining({ role: 'FACILITATOR', endDate: '2020-03-01', personCompleted: true })],
  ]);
});

test("a book's own records (#87): completed first, then facilitated, each once; a circle's own and those not completed left out", () => {
  const r = (role: 'tutor' | 'participant', endedOn: string | null, more: Partial<StudyRecord> = {}): StudyRecord => ({
    circleId: null, circleTitle: null, role, completed: true, endedOn, endedOnPrecision: 'MONTH', source: 'srpBook', unitNumber: null, studyItem: 'Book 2', localityName: null, status: null, sectionIds: [], ...more,
  });
  const b: MyStudyBook = { ...studyBook('2', []), records: [
    r('tutor', '2015-08-01'), r('participant', null), r('tutor', '2015-08-01', { source: 'srpActivity' }),
    r('participant', '2020-01-01', { circleId: 'c', source: 'roster' }), r('participant', '2019-01-01', { completed: false }),
  ] };
  expect(recordFacts(b)).toEqual([{ role: 'participant', state: 'done', endedOn: null, precision: 'MONTH' }, { role: 'tutor', state: 'done', endedOn: '2015-08-01', precision: 'MONTH' }]);
});

test("one circle's sections, and a record's (those cluster-notebook says it counts, #105) by its role", () => {
  const b = studyBook('2', [true, true, false]);
  b.sections[0].occasions = [{ date: 'd', circleId: 'a', circleTitle: 'A', tutorNames: [], role: 'tutor', gatheringId: null, note: null }];
  b.sections[1].occasions = [{ date: 'd', circleId: 'b', circleTitle: 'B', tutorNames: [], role: 'participant', gatheringId: null, note: null }];
  // The circle's whole unit, marked only where they had it there (#94); a circle with none of theirs opens to it blank.
  // Tutoring there counts as studied, with the bar, as the Sections card has it (#109).
  expect(circleSections(b, { id: 'a', unitNumber: 1 }).map(s => [s.number, s.studied, s.tutored])).toEqual([[1, true, true], [2, false, false], [3, false, false]]);
  // Its record's sections too (cn #712, #109): a completed SRP-only circle with no gatherings is no longer blank.
  expect(circleSections(b, { id: 'z', unitNumber: 1 }, { sectionIds: ['2-1', '2-2'], role: 'participant' }).map(s => [s.number, s.studied, s.tutored]))
    .toEqual([[1, false, false], [2, true, false], [3, true, false]]);
  expect(circleSections(b, { id: 'b', unitNumber: 1 }, { sectionIds: ['2-2'], role: 'tutor' }).map(s => [s.number, s.studied, s.tutored]))
    .toEqual([[1, false, false], [2, true, false], [3, true, true]]);
  expect(circleSections(b, { id: 'z', unitNumber: 1 }).every(s => !s.studied && !s.tutored)).toBe(true);
  expect(circleSections(b, { id: 'z', unitNumber: 2 })).toEqual([]);
  expect(recordSections(b, { sectionIds: ['2-0', '2-1', '2-2'], role: 'tutor' }).map(s => [s.number, s.tutored, s.studied])).toEqual([[1, true, true], [2, true, true], [3, true, true]]);
  // An unfinished one's first sections (cn #709), in book order, whatever its completion; none: nothing to open.
  expect(recordSections(b, { sectionIds: ['2-0', '2-1'], role: 'participant' }).map(s => [s.number, s.studied])).toEqual([[1, true], [2, true]]);
  expect(recordSections(b, { sectionIds: [], role: 'participant' })).toEqual([]);
});


test("a part's status on SRP's page (Q47), in place of its mark: now, repeating; NONE or COMPLETED as the mark says", () => {
  const r = (role: 'tutor' | 'participant', status: StudyRecord['status'], completed: boolean): StudyRecord => ({
    circleId: null, circleTitle: null, role, completed, endedOn: '2020-03-01', endedOnPrecision: 'MONTH', source: 'srpBook', unitNumber: null, studyItem: 'Book 2', localityName: null, status, sectionIds: [],
  });
  const facts = (records: StudyRecord[]) => recordFacts({ ...studyBook('2', []), records }).map(f => [f.role, f.state, f.endedOn]);
  expect(facts([r('tutor', 'IN_PROGRESS', false), r('participant', 'REPEATING', true)])).toEqual([['participant', 'repeating', null], ['tutor', 'now', null]]);
  expect(facts([r('participant', 'COMPLETED', true), r('tutor', 'NONE', false)])).toEqual([['participant', 'done', '2020-03-01']]);
});

test('a circle\'s own page reads its dates as its row does (#103): their own, and their mark from its roster', () => {
  const ended = circle('c', { completed: true, startedOn: '2026-09-01', completedOn: '2026-11-30', current: false, joinedOn: '2026-10-01', joinedHow: 'SRP_READ' });
  const dates = (c: MyStudyCircle, mark: boolean | null) => activityDatesText(circleRecord(c, undefined, c.id, 'Book 2', 'Title 2', mark));
  expect(dates(ended, true)).toBe('about Oct 1, 2026 → Nov 30, 2026 (completed)');
  expect(dates(ended, false)).toBe('about Oct 1, 2026 → Nov 30, 2026 (did not complete)');
  expect(dates({ ...ended, suspended: true }, false)).toBe('about Oct 1, 2026 → Nov 30, 2026 (suspended)');
});
