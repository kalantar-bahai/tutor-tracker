import type { BookRef, MyStudy, MyStudyBook, MyStudyCircle } from './clusterNotebook/types';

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
