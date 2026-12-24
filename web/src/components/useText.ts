import { useFormatter, useTranslations } from 'next-intl';
import { byUnit } from '@/lib/sections';
import type { BookRef, SectionRef } from '@/lib/clusterNotebook/types';

/** Text used on several screens: dates, books and lists of sections. */
export function useText() {
  const t = useTranslations('text');
  const format = useFormatter();
  const full = (book: BookRef) => t('bookTitle', { book: book.number, title: book.title });
  return {
    // Calendar days: formatted in UTC so that no time zone moves them.
    day: (date: string) => format.dateTime(new Date(`${date}T00:00:00Z`), {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
    }),
    /** A calendar day without its weekday: "Dec 20, 2026". */
    date: (date: string) => format.dateTime(new Date(`${date}T00:00:00Z`), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
    /** "Book 1"; a branch course ("3-BR1") also needs its title to be told apart from its book. */
    book: (book: BookRef) => (book.key === String(book.number) ? t('book', { book: book.number }) : full(book)),
    /** "Book 1 · Reflections on the Life of the Spirit". */
    bookTitle: full,
    /** What a circle studies: "Book 3 · Unit 1", "Book 1", or that its study item matches no book. */
    covers: (circle: { book: BookRef | null; unitNumber: number | null }) => !circle.book ? t('noBook')
      : circle.unitNumber === null ? full(circle.book) : t('bookUnit', { book: full(circle.book), unit: circle.unitNumber }),
    /** A circle's heading: "Book 1: Reflections on the Life of the Spirit", "… · Unit 1"; its name when it matches no book. */
    heading: (circle: { title: string; book: BookRef | null; unitNumber: number | null }) => {
      if (!circle.book) return circle.title;
      const book = t('bookHeading', { book: circle.book.number, title: circle.book.title });
      return circle.unitNumber === null ? book : t('bookUnit', { book, unit: circle.unitNumber });
    },
    sections: (sections: SectionRef[]) => (sections.length === 0 ? t('noSections')
      : byUnit(sections).map(u => t('unitSections', { unit: u.unit, count: u.count, sections: u.ranges })).join('; ')),
  };
}
