import { useTranslations } from 'next-intl';
import type { CircleOverview } from '@/lib/clusterNotebook/types';
import { useText } from './useText';

/** "Book 1 · … · Completed" and "4 of 33 sections · 5 participants", as the Accompanying lists show a circle. */
export function CompletedTag() {
  const t = useTranslations('accompanying');
  return <span className="rounded-full bg-[#edf2f7] px-2 py-[1px] text-xs font-semibold text-[#4a5568]">{t('completed')}</span>;
}

export function useCircleCounts() {
  const t = useTranslations('accompanying');
  const home = useTranslations('home');
  return (c: CircleOverview, withParticipants = true) => [
    ...(c.sectionTotal > 0 ? [t('sectionsDone', { done: c.sectionsDone, total: c.sectionTotal })] : []),
    ...(withParticipants ? [home('participantCount', { count: c.participantCount })] : []),
  ].join(' · ');
}

export function Covers({ circle }: { circle: CircleOverview }) {
  const text = useText();
  return (
    <span className="flex flex-wrap items-center gap-x-2 text-sm text-[#4a5568]">
      {text.covers(circle)}{circle.completed && <CompletedTag />}
    </span>
  );
}
