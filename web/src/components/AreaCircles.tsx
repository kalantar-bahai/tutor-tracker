import Link from 'next/link';
import { Fragment } from 'react';
import { useTranslations } from 'next-intl';
import { byPlace, isQuiet } from '@/lib/accompanying';
import type { CircleOverview } from '@/lib/clusterNotebook/types';
import Card from './Card';
import { Covers, useCircleCounts } from './CircleOverviewLines';
import { TutorName } from './SignInIcon';
import { useText } from './useText';

/** Circles in the caller's areas, by place; `today` (YYYY-MM-DD) decides which have been quiet for 6 weeks. */
export default function AreaCircles({ circles, today, showCompleted }: { circles: CircleOverview[]; today: string; showCompleted: boolean }) {
  const t = useTranslations('accompanying');
  const home = useTranslations('home');
  const text = useText();
  const counts = useCircleCounts();
  return (
    <Card title={t('circles')}>
      <div className="flex justify-end border-b border-[#edf2f7] px-4">
        <Link href={showCompleted ? '/?tab=accompanying' : '/?tab=accompanying&completed=1'} scroll={false}
          className="flex h-11 items-center text-sm font-semibold text-[#2c5282]">
          {showCompleted ? t('hideCompleted') : t('showCompleted')}
        </Link>
      </div>
      {circles.length === 0 && <p className="p-4 text-[15px]">{showCompleted ? t('noCirclesAtAll') : t('noCircles')}</p>}
      {byPlace(circles).map(({ place, circles: list }) => (
        <Fragment key={place}>
          <h3 className="border-b border-[#edf2f7] bg-[#f7fafc] px-4 py-2 text-[13px] font-semibold text-[#4a5568]">{place}</h3>
          <ul>
            {list.map(c => {
              // A completed circle isn't expected to meet.
              const quiet = !c.completed && isQuiet(c.lastGatheringOn, today);
              return (
                <li key={c.id} className="border-b border-[#edf2f7] last:border-b-0">
                  <Link href={`/circles/${encodeURIComponent(c.id)}?from=accompanying`} className="flex flex-col gap-1 px-4 py-[14px]">
                    <span className="flex justify-between gap-2">
                      <span className="text-base font-semibold">{c.title}</span>
                      <span aria-hidden="true" className="shrink-0 text-[#2c5282]">›</span>
                    </span>
                    <Covers circle={c} />
                    {c.tutors.length > 0 && (
                      <span className="flex flex-wrap gap-x-3 text-sm">
                        {c.tutors.map((tutor, i) => (
                          <TutorName key={tutor.individualId ?? `unheld-${i}`} name={tutor.displayName} account={tutor.account}
                            held={tutor.individualId !== null} />
                        ))}
                      </span>
                    )}
                    <span className="text-sm text-[#4a5568]">{counts(c)}</span>
                    <span className={`text-[13px] ${quiet ? 'font-semibold text-[#c05621]' : 'text-[#4a5568]'}`}>
                      {c.lastGatheringOn ? t('lastGathering', { date: text.day(c.lastGatheringOn) }) : home('noGatherings')}
                      {quiet && <span className="sr-only"> · {t('quiet')}</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Fragment>
      ))}
    </Card>
  );
}
