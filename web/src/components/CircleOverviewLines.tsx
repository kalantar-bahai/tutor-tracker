import { useTranslations } from 'next-intl';
import type { CircleOverview } from '@/lib/clusterNotebook/types';

/** The Completed tag on a circle in the Accompanying lists; "Suspended" for one ended by Suspend (#103). */
export function CompletedTag({ suspended = false }: { suspended?: boolean }) {
  const t = useTranslations('accompanying');
  return <span className="rounded-full bg-[#edf2f7] px-2 py-[1px] text-xs font-semibold text-[#4a5568]">{t(suspended ? 'suspended' : 'completed')}</span>;
}

/** "5 participants · 4 of 33 sections"; the progress is left out when the book's sections aren't set up. */
export function useCircleCounts() {
  const t = useTranslations('accompanying');
  const home = useTranslations('home');
  return (c: CircleOverview, withParticipants = true) => [
    ...(withParticipants ? [home('participantCount', { count: c.participantCount })] : []),
    ...(c.sectionTotal > 0 ? [t('sectionsDone', { done: c.sectionsDone, total: c.sectionTotal })] : []),
  ].join(' · ');
}
