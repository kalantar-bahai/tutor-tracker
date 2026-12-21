import { useFormatter, useTranslations } from 'next-intl';
import type { StudyTime } from '@/lib/clusterNotebook/types';
import Card from './Card';
import { useText } from './useText';

export default function StudyTimes({ times }: { times: StudyTime[] }) {
  const t = useTranslations('section');
  const format = useFormatter();
  const text = useText();
  return (
    <Card title={t('studied', { count: times.length })}>
      {times.length === 0 && <p className="p-4 text-[15px]">{t('never')}</p>}
      {times.map((time, i) => (
        <div key={time.gatheringId ?? `${time.date}-${i}`} className="flex flex-col gap-1 border-b border-[#edf2f7] px-4 py-3 last:border-b-0">
          <span className="flex items-center gap-2 text-[15px] font-semibold">
            {text.day(time.date)}
            {time.tutored && <span className="rounded-full bg-[#ebf4ff] px-2 py-[1px] text-xs font-semibold text-[#2c5282]">{t('tutored')}</span>}
          </span>
          <span className="text-sm text-[#4a5568]">{time.circleTitle}</span>
          {time.tutorNames.length > 0 && (
            <span className="text-[13px] text-[#4a5568]">{t('tutors', { count: time.tutorNames.length, names: format.list(time.tutorNames) })}</span>
          )}
        </div>
      ))}
    </Card>
  );
}
