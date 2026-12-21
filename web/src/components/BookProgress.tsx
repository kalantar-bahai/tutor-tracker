import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { BookProgress, Note } from '@/lib/clusterNotebook/types';
import { unitsOf } from '@/lib/sections';
import Card from './Card';
import { useText } from './useText';

export function BookTabs({ individualId, books, chosenKey }: { individualId: string; books: BookProgress[]; chosenKey: string }) {
  const t = useTranslations('progress');
  const text = useText();
  return (
    <nav aria-label={t('books')} className="-mx-4 flex gap-2 overflow-x-auto px-4">
      {books.map(b => (
        <Link key={b.book.key} href={`/people/${encodeURIComponent(individualId)}?book=${encodeURIComponent(b.book.key)}`} replace scroll={false}
          aria-current={b.book.key === chosenKey ? 'page' : undefined}
          className="choice flex h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4">
          {b.sections.length ? t('bookCount', { book: text.book(b.book), studied: b.studiedCount, total: b.sections.length }) : text.book(b.book)}
        </Link>
      ))}
    </nav>
  );
}

export function BookGrid({ individualId, progress, notes }: { individualId: string; progress: BookProgress; notes: Note[] }) {
  const t = useTranslations('progress');
  const text = useText();
  const { book, sections } = progress;
  const studied = new Set(sections.filter(s => s.studied).map(s => s.section.id));
  const noted = new Set(notes.flatMap(n => (n.section ? [n.section.id] : [])));
  const units = unitsOf(sections.map(s => s.section));
  return (
    <Card title={t('sectionsStudied', { book: text.bookTitle(book) })}>
      {units.length === 0 ? <p className="p-4 text-[15px]">{t('notSetUp')}</p> : (
        <div className="flex flex-col gap-[14px] px-4 py-3">
          {units.map(u => {
            const studiedCount = u.sections.filter(s => studied.has(s.id)).length;
            return (
              <div key={u.number} className="flex flex-col gap-[6px]">
                <h3 className="text-sm font-semibold">
                  {u.title ? t('unitTitle', { unit: u.number, title: u.title }) : t('unit', { unit: u.number })}
                  <span className="font-normal text-[#4a5568]"> · {studiedCount === u.sections.length
                    ? t('all', { total: studiedCount }) : t('count', { studied: studiedCount, total: u.sections.length })}</span>
                </h3>
                <div className="grid grid-cols-8 gap-1">
                  {u.sections.map(s => {
                    const isStudied = studied.has(s.id);
                    const isNoted = noted.has(s.id);
                    return (
                      <Link key={s.id} href={`/people/${encodeURIComponent(individualId)}/sections/${encodeURIComponent(s.id)}`}
                        aria-label={t('sectionLabel', { section: s.number, studied: String(isStudied), noted: String(isNoted) })}
                        className={`cell h-9 rounded-md text-[13px] ${isStudied ? 'cell-on' : ''} ${isNoted ? 'cell-noted' : ''}`}>
                        {s.number}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <div className="legend" aria-hidden="true">
            <span><i className="cell cell-on" />{t('legendStudied')}</span>
            <span><i className="cell cell-on cell-noted" />{t('legendNote')}</span>
            <span><i className="cell" />{t('legendNot')}</span>
          </div>
          <span className="text-[13px] text-[#4a5568]">{t('tapSection')}</span>
        </div>
      )}
    </Card>
  );
}
