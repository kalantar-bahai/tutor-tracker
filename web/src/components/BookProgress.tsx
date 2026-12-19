import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Progress } from '@/lib/clusterNotebook/types';
import Card from './Card';

const sectionCount = (b: Progress['books'][number]) => b.book.units.reduce((sum, u) => sum + u.sections.length, 0);

export function BookTabs({ personId, books, chosenId }: { personId: string; books: Progress['books']; chosenId: string }) {
  const t = useTranslations('progress');
  return (
    <nav aria-label={t('books')} className="-mx-4 flex gap-2 overflow-x-auto px-4">
      {books.map(b => {
        const total = sectionCount(b);
        return (
          <Link key={b.book.id} href={`/people/${encodeURIComponent(personId)}?book=${encodeURIComponent(b.book.id)}`} replace scroll={false}
            aria-current={b.book.id === chosenId ? 'page' : undefined}
            className="choice flex h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4">
            {total ? t('bookCount', { book: b.book.name, studied: b.studiedSectionIds.length, total }) : b.book.name}
          </Link>
        );
      })}
    </nav>
  );
}

export function BookGrid({ personId, progress }: { personId: string; progress: Progress['books'][number] }) {
  const t = useTranslations('progress');
  const { book, studiedSectionIds, notedSectionIds } = progress;
  return (
    <Card title={t('sectionsStudied', { book: book.name })}>
      {book.units.length === 0 ? <p className="p-4 text-[15px]">{t('notSetUp')}</p> : (
        <div className="flex flex-col gap-[14px] px-4 py-3">
          {book.units.map(u => {
            const studiedCount = u.sections.filter(s => studiedSectionIds.includes(s.id)).length;
            return (
              <div key={u.id} className="flex flex-col gap-[6px]">
                <h3 className="text-sm font-semibold">
                  {u.title ? t('unitTitle', { unit: u.number, title: u.title }) : t('unit', { unit: u.number })}
                  <span className="font-normal text-[#4a5568]"> · {studiedCount === u.sections.length
                    ? t('all', { total: studiedCount }) : t('count', { studied: studiedCount, total: u.sections.length })}</span>
                </h3>
                <div className="grid grid-cols-8 gap-1">
                  {u.sections.map(s => {
                    const studied = studiedSectionIds.includes(s.id);
                    const noted = notedSectionIds.includes(s.id);
                    return (
                      <Link key={s.id} href={`/people/${encodeURIComponent(personId)}/sections/${encodeURIComponent(s.id)}`}
                        aria-label={t('sectionLabel', { section: s.number, studied: String(studied), noted: String(noted) })}
                        className={`cell h-9 rounded-md text-[13px] ${studied ? 'cell-on' : ''} ${noted ? 'cell-noted' : ''}`}>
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
