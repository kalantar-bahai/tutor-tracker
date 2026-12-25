import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { CircleCreate, CircleSummary } from '@/lib/clusterNotebook/types';
import CollapsibleCard from './CollapsibleCard';
import { CircleStartRows, StartCircleLink } from './CircleStarts';
import { useText } from './useText';

/**
 * The caller's circles; with addHref, "+ Add" for a new one, and `creates`, the new ones SRP doesn't show yet, first.
 * Open at first; it closes like "Circles I tutored before" under it (#72).
 */
export default function CircleList({ circles, addHref = null, creates = [] }:
  { circles: CircleSummary[]; addHref?: string | null; creates?: CircleCreate[] }) {
  const t = useTranslations('home');
  const text = useText();
  return (
    <CollapsibleCard title={t('circles')} defaultOpen action={addHref ? <StartCircleLink href={addHref} /> : undefined}>
      <CircleStartRows creates={creates} />
      {circles.length === 0 && creates.length === 0 && <p className="p-4 text-[15px]">{t('noCircles')}</p>}
      {circles.map(c => (
        <Link key={c.id} href={`/circles/${encodeURIComponent(c.id)}`}
          className="flex flex-col gap-1 border-b border-[#edf2f7] px-4 py-[14px] last:border-b-0">
          <span className="flex justify-between gap-2">
            <span className="text-base font-semibold">{c.title}</span>
            <span aria-hidden="true" className="shrink-0 text-[#2c5282]">›</span>
          </span>
          <span className="text-sm text-[#4a5568]">{text.covers(c)} · {t('participantCount', { count: c.participantCount })}</span>
          <span className="text-[13px] text-[#4a5568]">
            {c.lastGathering
              ? t('lastGathering', { date: text.day(c.lastGathering.date), sections: text.sections(c.lastGathering.sections) })
              : t('noGatherings')}
          </span>
        </Link>
      ))}
    </CollapsibleCard>
  );
}
