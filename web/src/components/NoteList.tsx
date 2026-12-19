import { useTranslations } from 'next-intl';
import type { Note } from '@/lib/clusterNotebook/types';
import { useText } from './useText';

export default function NoteList({ notes, showSection = false }: { notes: Note[]; showSection?: boolean }) {
  const t = useTranslations('note');
  const text = useText();
  if (notes.length === 0) return <p className="border-b border-[#edf2f7] px-4 py-3 text-[15px]">{t('none')}</p>;
  return notes.map(n => (
    <div key={n.id} className="flex flex-col gap-1 border-b border-[#edf2f7] px-4 py-3">
      <span className="text-xs text-[#4a5568]">
        {[n.authorName, text.day(n.date), n.placeName, showSection && n.section
          && t('section', { book: n.section.bookName, unit: n.section.unitNumber, section: n.section.number })].filter(Boolean).join(' · ')}
      </span>
      <span className="whitespace-pre-wrap text-[15px] leading-[1.4]">{n.text}</span>
    </div>
  ));
}
