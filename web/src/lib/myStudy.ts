import { withOwnDates, type ActivityRecord } from '@kalantar-bahai/activity-ui';
import type { BookRef, MyStudy, MyStudyBook, MyStudyCircle, MyStudySection, StudyRecord, StudyRole } from './clusterNotebook/types';

// My study (#36): a person's own record, books first, counted across all their circles.

/** A book's square label: its number, or "3·1" for a branch course ("3-BR1"). */
export function bookLabel(book: BookRef): string {
  const branch = /^(\d+)-BR(\d+)$/.exec(book.key);
  return branch ? `${branch[1]}·${branch[2]}` : String(book.number);
}

export type BookState = 'done' | 'part' | 'none' | 'notSetUp';

export interface BookCount {
  studied: number; total: number; state: BookState; percent: number;
  /** Sections tutored (cn #692), and their share: the orange bar under a square. */
  facilitated: number; facilitatedPercent: number;
}

/** How much of the book they have studied: its sections, retired ones only where studied (cluster-notebook lists those). */
export function countOf(book: MyStudyBook): BookCount {
  const total = book.sections.length;
  const studied = book.sections.filter(s => s.studied).length;
  const state: BookState = total === 0 ? 'notSetUp' : studied === 0 ? 'none' : studied === total ? 'done' : 'part';
  const facilitated = book.sections.filter(s => s.facilitated).length;
  const share = (n: number) => (total ? Math.round((100 * n) / total) : 0);
  return { studied, total, state, percent: share(studied), facilitated, facilitatedPercent: share(facilitated) };
}

/**
 * On the roster now of an open circle for this book (#87): as its tutor ('tutoring', the orange dot) or as a participant
 * ('studying', the blue one); tutoring first when both.
 */
export function nowOn(circles: MyStudyCircle[], bookKey: string): 'tutoring' | 'studying' | null {
  const now = circles.filter(c => c.book?.key === bookKey && !c.completed && c.current);
  return now.some(c => c.role === 'tutor') ? 'tutoring' : now.length ? 'studying' : null;
}

/**
 * Whether a circle covers a section, by cluster-notebook's unitNumber ("the one unit it covers; null for a whole book"):
 * the rule a circle's row grid uses too (#109).
 */
export function covers(circle: Pick<MyStudyCircle, 'unitNumber'>, section: Pick<MyStudySection, 'unitNumber' | 'retired'>): boolean {
  return !section.retired && (circle.unitNumber === null || section.unitNumber === circle.unitNumber);
}

/**
 * The open circles of this book they're on now in this role whose study covers the section (#115, owner's Q58): each
 * "Studying now in …" on its page until a gathering there has them at it. They count nothing.
 */
export function circlesNow(circles: MyStudyCircle[], bookKey: string, section: MyStudySection, role: StudyRole): MyStudyCircle[] {
  return circles.filter(c => c.role === role && c.current && !c.completed && !c.suspended && c.book?.key === bookKey && covers(c, section)
    && !section.occasions.some(o => o.role === role && o.circleId === c.id));
}

/** Their circles for a book, the earliest start first (several short ones, such as camps, add up to one book). */
export function circlesFor(circles: MyStudyCircle[], bookKey: string): MyStudyCircle[] {
  return circles.filter(c => c.book?.key === bookKey)
    .sort((a, b) => (a.startedOn ?? '9999').localeCompare(b.startedOn ?? '9999') || a.title.localeCompare(b.title));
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
 * A book's history in one list (records from their own SRP record, Q35 C, included: those have no circle, so no link,
 * and an activity's place is its locality) (#72 step A2; owner's nucleus Q287: every source in one list): each of their circles for
 * it with what its record says (their completion, SRP's end date, where the record comes from), and any record of a
 * circle not among them. In activity-ui's ActivityRecord shape, for its ActivityRecordRow; `studyItem` is the book as
 * this app names it ("Book 3", "Book 3 · Unit 2").
 */
export type BookHistoryEntry = {
  record: ActivityRecord; circle: MyStudyCircle | null; source: StudyRecord['source'] | null;
  /** The sections its record counts (cn #712), beyond the gatherings: a circle's row shows them too (#109). */
  counted: StudyRecord | null;
  /** A record with no circle here: the sections it covers open under its row (#87). */
  recordOf: StudyRecord | null;
};
/** Where a circle met, unless its title already says so ("Book 8, Locality B - …"): the row names it once (#94). */
const placeUnlessNamed = (place: string | null, title: string | null) => place && title?.includes(place) ? null : place;

/**
 * One of their circles, or a record of one, as activity-ui's ActivityRecord: what its record says (their completion,
 * SRP's end date), narrowed by their own join and leave dates where known. The row in "Your circles for this book", and
 * the dates on the circle's own page (#103). personCompleted: their mark where there is no record, as its roster gives it.
 */
export function circleRecord(c: MyStudyCircle | null, r: StudyRecord | undefined, key: string, studyItem: string | null, bookTitle: string | null,
  personCompleted?: boolean | null): ActivityRecord {
  const role = (c?.role ?? r?.role) === 'tutor' ? 'FACILITATOR' : 'PARTICIPANT';
  const completed = c ? c.completed : true;
  return withOwnDates({
    activityId: c?.id ?? key, activityType: 'sc', heldAt: placeUnlessNamed(c?.place ?? r?.localityName ?? null, c?.title ?? r?.circleTitle ?? null), role,
    studyItem, studyItemTitle: bookTitle,
    startDate: c?.startedOn ?? null, endDate: r?.endedOn ?? c?.completedOn ?? null, completed,
    current: !completed && (c?.current ?? false), personCompleted: personCompleted !== undefined ? personCompleted : r ? r.completed : null,
    // Ended by Suspend (cn #703, #103): "(suspended)" in place of "(completed)" or "(did not complete)" (activity-ui #50).
    suspended: c?.suspended ?? false,
    // Off the roster of a circle still going, with no end date: "· left" (activity-ui #38).
    left: !!c && !c.completed && !c.current && !(r?.endedOn ?? c.completedOn),
    // The circle's own name (activity-ui #34), so two at one place differ.
    title: c?.title ?? r?.circleTitle ?? null,
    // Each date as precisely as SRP holds it (cn #657, activity-ui #36).
    startPrecision: c?.startedOnPrecision ?? null, endPrecision: r ? r.endedOnPrecision : c?.completedOnPrecision ?? null,
  }, c ?? {});
}

export function bookHistory(circles: MyStudyCircle[], book: MyStudyBook, studyItem: (unitNumber: number | null) => string): BookHistoryEntry[] {
  const mine = circlesFor(circles, book.book.key);
  const recordOf = (id: string) => book.records.filter(r => r.circleId === id).at(-1);
  const entry = (c: MyStudyCircle | null, r: StudyRecord | undefined, i: number): BookHistoryEntry => ({
    circle: c, source: r?.source ?? null, recordOf: c ? null : r ?? null, counted: r ?? null,
    record: circleRecord(c, r, `record-${i}`, studyItem(c ? c.unitNumber : r?.unitNumber ?? null), book.book.title),
  });
  const seen = new Set(mine.map(c => c.id));
  return [
    ...mine.map((c, i) => entry(c, recordOf(c.id), i)),
    ...book.records.flatMap((r, i) => (r.circleId && seen.has(r.circleId) ? [] : [entry(null, r, mine.length + i)])),
  ];
}

/**
 * What the book's own records say (#87, owner's Q48 answer 2), with no word of where they come from: "Completed ·
 * Facilitated Aug 2015", each date as precisely as held, or "Facilitating now", "Repeating". Only records of no circle here (the person's own SRP record):
 * a circle's own shows in the history.
 */
export type RecordFact = { role: 'tutor' | 'participant'; state: 'done' | 'now' | 'repeating'; endedOn: string | null; precision: StudyRecord['endedOnPrecision'] };

export function recordFacts(book: MyStudyBook): RecordFact[] {
  const facts = book.records.filter(r => !r.circleId && (r.source === 'srpBook' || r.source === 'srpActivity'))
    .flatMap((r): RecordFact[] => {
      // In place of the mark, as SRP's page shows it (Q47): "Facilitating now", "Repeating".
      const state = r.status === 'REPEATING' ? 'repeating' : r.status === 'IN_PROGRESS' ? 'now' : r.completed ? 'done' : null;
      return state ? [{ role: r.role, state, endedOn: state === 'done' ? r.endedOn : null, precision: r.endedOnPrecision }] : [];
    });
  // Once each: SRP can list a book twice (an activity's item and the person's own).
  const seen = new Set<string>();
  return facts.filter(f => { const k = `${f.role}|${f.state}|${f.endedOn}`; return !seen.has(k) && (seen.add(k), true); })
    .sort((a, b) => (a.role === b.role ? 0 : a.role === 'participant' ? -1 : 1));
}

/**
 * The sections of one circle (#87, #94): its unit's (the whole book's for a circle with none), studied where they had
 * them there or its record counts them (cn #712, #109), with the bar where they tutored them; unmarked where neither, so
 * every circle opens to its grid. A retired section only when they had it there.
 */
export function circleSections(book: MyStudyBook, circle: Pick<MyStudyCircle, 'id' | 'unitNumber'>, record: Pick<StudyRecord, 'sectionIds' | 'role'> | null = null): RowCell[] {
  const counted = new Set(record?.sectionIds ?? []);
  return book.sections.flatMap(s => {
    const here = s.occasions.filter(o => o.circleId === circle.id);
    const byRecord = counted.has(s.id);
    const ours = covers(circle, s);
    // As the Sections card marks them (#109): studied by any gathering there, tutoring included, or by its record.
    return here.length || byRecord || ours
      ? [{ id: s.id, unitNumber: s.unitNumber, number: s.number, studied: here.length > 0 || byRecord,
        tutored: here.some(o => o.role === 'tutor') || (byRecord && record?.role === 'tutor') }] : [];
  });
}

/** One square of a row's grid: studied (tutoring included) and tutored, as the Sections card marks them (#109). */
export type RowCell = { id: string; unitNumber: number; number: number; studied: boolean; tutored: boolean };

/** The sections a record with no circle here counts, as cluster-notebook gives them (cn #712), by its role. */
export function recordSections(book: MyStudyBook, record: Pick<StudyRecord, 'sectionIds' | 'role'>): RowCell[] {
  const counted = new Set(record.sectionIds);
  return book.sections.filter(s => counted.has(s.id))
    .map(s => ({ id: s.id, unitNumber: s.unitNumber, number: s.number, studied: true, tutored: record.role === 'tutor' }));
}

