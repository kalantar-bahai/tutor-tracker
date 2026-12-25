import type { ActivityRecord, DatePrecision } from '@kalantar-bahai/activity-ui';
import type { BookRef, MyStudy, MyStudyBook, MyStudyCircle, StudyRecord } from './clusterNotebook/types';

// My study (#36): a person's own record, books first, counted across all their circles.

/** A book's square label: its number, or "3·1" for a branch course ("3-BR1"). */
export function bookLabel(book: BookRef): string {
  const branch = /^(\d+)-BR(\d+)$/.exec(book.key);
  return branch ? `${branch[1]}·${branch[2]}` : String(book.number);
}

export type BookState = 'done' | 'part' | 'none' | 'notSetUp';

export interface BookCount { studied: number; total: number; state: BookState; percent: number }

/** How much of the book they have studied: its sections, retired ones only where studied (cluster-notebook lists those). */
export function countOf(book: MyStudyBook): BookCount {
  const total = book.sections.length;
  const studied = book.sections.filter(s => s.studied).length;
  const state: BookState = total === 0 ? 'notSetUp' : studied === 0 ? 'none' : studied === total ? 'done' : 'part';
  return { studied, total, state, percent: total ? Math.round((100 * studied) / total) : 0 };
}

/** On the roster now of an open circle for this book. */
export function studyingNow(circles: MyStudyCircle[], bookKey: string): boolean {
  return circles.some(c => c.book?.key === bookKey && !c.completed && c.current);
}

/** Their circles for a book, the earliest start first (several short ones, such as camps, add up to one book). */
export function circlesFor(circles: MyStudyCircle[], bookKey: string): MyStudyCircle[] {
  return circles.filter(c => c.book?.key === bookKey)
    .sort((a, b) => (a.startedOn ?? '9999').localeCompare(b.startedOn ?? '9999') || a.title.localeCompare(b.title));
}

/** Books with at least one section studied, in the book list's order. */
export function yourBooks(study: MyStudy): MyStudyBook[] {
  return study.books.filter(b => countOf(b).studied > 0);
}

/** The section and its book, or null when it isn't in the book list. */
export function findSection(study: MyStudy, sectionId: string) {
  for (const b of study.books) {
    const section = b.sections.find(s => s.id === sectionId);
    if (section) return { book: b.book, section };
  }
  return null;
}

/**
 * A book's history in one list (#72 step A2; owner's nucleus Q287: every source in one list): each of their circles for
 * it with what its record says (their completion, SRP's end date, where the record comes from), and any record of a
 * circle not among them. In activity-ui's ActivityRecord shape, for its ActivityRecordRow; `studyItem` is the book as
 * this app names it ("Book 3", "Book 3 · Unit 2").
 */
const RANK: Record<DatePrecision, number> = { DAY: 0, MONTH: 1, YEAR: 2 };
/** The less precise of two (null: as given, a day); undefined when both are null. */
export function coarser(a: DatePrecision | null, b: DatePrecision | null): DatePrecision | undefined {
  if (!a && !b) return undefined;
  return RANK[a ?? 'DAY'] >= RANK[b ?? 'DAY'] ? (a ?? 'DAY') : (b ?? 'DAY');
}

export type BookHistoryEntry = {
  record: ActivityRecord; circle: MyStudyCircle | null; source: StudyRecord['source'] | null;
};
export function bookHistory(circles: MyStudyCircle[], book: MyStudyBook, studyItem: (unitNumber: number | null) => string): BookHistoryEntry[] {
  const mine = circlesFor(circles, book.book.key);
  const recordOf = (id: string) => book.records.filter(r => r.circleId === id).at(-1);
  const entry = (c: MyStudyCircle | null, r: StudyRecord | undefined, i: number): BookHistoryEntry => {
    const role = (c?.role ?? r?.role) === 'tutor' ? 'FACILITATOR' : 'PARTICIPANT';
    const completed = c ? c.completed : true;
    return {
      circle: c, source: r?.source ?? null,
      record: {
        activityId: c?.id ?? `record-${i}`, activityType: 'sc', heldAt: c?.place ?? null, role,
        studyItem: studyItem(c ? c.unitNumber : r?.unitNumber ?? null), studyItemTitle: book.book.title,
        startDate: c?.startedOn ?? null, endDate: r?.endedOn ?? c?.completedOn ?? null, completed,
        current: !completed && (c?.current ?? false), personCompleted: r ? r.completed : null,
        // The circle's own name (activity-ui #34), so two at one place differ.
        title: c?.title ?? r?.circleTitle ?? null,
        // ActivityRecord takes one precision for both its dates: the coarser of the two, so neither shows a day SRP
        // doesn't have (cn #657). Reported to activity-ui: one precision per date.
        precision: coarser(c?.startedOnPrecision ?? null, r ? r.endedOnPrecision : c?.completedOnPrecision ?? null),
      },
    };
  };
  const seen = new Set(mine.map(c => c.id));
  return [
    ...mine.map((c, i) => entry(c, recordOf(c.id), i)),
    ...book.records.flatMap((r, i) => (r.circleId && seen.has(r.circleId) ? [] : [entry(null, r, mine.length + i)])),
  ];
}
