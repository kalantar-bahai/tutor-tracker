import { useTranslations } from 'next-intl';
import type { MyStudySection, Note } from '@/lib/clusterNotebook/types';
import Card from './Card';
import LocalDay from './LocalDay';
import { useText } from './useText';

type Item = { key: string; at: string; label: React.ReactNode[]; text: string };

/**
 * A section's one Notes list (#111, owner's Q56), across every circle, newest first; each labelled by its kind, date and
 * circle: the notes of gatherings where they tutored it (where the viewer may read them), and on a person's page the
 * notes about them on it. top: the caller's own note (My study); footer: Add a note on the section (a person's page).
 */
export default function SectionNotes({ section, notes = [], top, footer }: { section: MyStudySection; notes?: Note[]; top?: React.ReactNode; footer?: React.ReactNode }) {
  const t = useTranslations();
  const text = useText();
  const items: Item[] = [
    ...section.occasions.filter(o => o.role === 'tutor' && o.note).map((o, i): Item => ({
      key: `g-${o.gatheringId ?? i}`, at: o.date, text: o.note!, label: [t('study.gatheringNote'), text.day(o.date), o.circleTitle],
    })),
    ...notes.map((n): Item => ({
      key: n.id, at: n.createdAt, text: n.text, label: [n.authorName ?? t('note.someone'), <LocalDay key="day" at={n.createdAt} />, n.circleTitle],
    })),
  ].sort((x, y) => y.at.localeCompare(x.at));
  return (
    <Card title={t('section.notes')}>
      {top}
      {items.length === 0 && !top && <p className="px-4 py-3 text-[15px]">{t('note.none')}</p>}
      {items.map(n => (
        <div key={n.key} className="flex flex-col gap-1 border-b border-[#edf2f7] px-4 py-3 last:border-b-0">
          <span className="text-xs text-[#4a5568]">
            {n.label.filter(Boolean).map((part, i) => <span key={i}>{i > 0 && ' · '}{part}</span>)}
          </span>
          <span className="whitespace-pre-wrap text-[15px] leading-[1.4]">{n.text}</span>
        </div>
      ))}
      {footer}
    </Card>
  );
}
