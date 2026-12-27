import type { Route } from 'next';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { MyStudyCircle } from '@/lib/clusterNotebook/types';
import CollapsibleCard from './CollapsibleCard';
import { CircleFacts } from './MyStudy';

/** The completed circles the caller tutored, the latest ended first, those with no end date recorded last (#72). */
export function pastCircles(circles: MyStudyCircle[]): MyStudyCircle[] {
  return circles.filter(c => c.completed && c.role === 'tutor')
    .sort((a, b) => (b.completedOn ?? '').localeCompare(a.completedOn ?? '') || a.title.localeCompare(b.title));
}

/**
 * "Circles I tutored before" (#72, owner's Q35), closed at first: each opens the finished circle, read only. Not shown
 * when there are none.
 */
export default function PastCircles({ circles }: { circles: MyStudyCircle[] }) {
  const t = useTranslations('home');
  const past = pastCircles(circles);
  if (past.length === 0) return null;
  return (
    <CollapsibleCard title={t('pastCircles', { count: past.length })} defaultOpen={false}>
      {past.map(c => (
        <Link key={c.id} href={`/circles/${encodeURIComponent(c.id)}` as Route}
          className="flex flex-col gap-1 border-b border-[#edf2f7] px-4 py-[14px] last:border-b-0">
          <span className="flex justify-between gap-2">
            <span className="text-base font-semibold">{c.title}</span>
            <span aria-hidden="true" className="shrink-0 text-[#2c5282]">›</span>
          </span>
          <CircleFacts circle={c} />
          {/* No one completes a suspended circle (#103): no count. */}
          {c.participantsOnLastBook && !c.suspended ? (
            <span className="text-sm text-[#4a5568]">{t('participantsCompleted', { completed: c.participantsCompleted ?? 0, total: c.participantsOnLastBook })}</span>
          ) : null}
        </Link>
      ))}
    </CollapsibleCard>
  );
}
