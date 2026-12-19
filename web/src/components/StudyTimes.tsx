import { useFormatter, useTranslations } from 'next-intl';
import type { SectionDetail } from '@/lib/clusterNotebook/types';
import Card from './Card';
import { useText } from './useText';

export default function StudyTimes({ times }: { times: SectionDetail['times'] }) {
  const t = useTranslations('section');
  const format = useFormatter();
  const text = useText();
  return (
    <Card title={t('studied', { count: times.length })}>
      {times.length === 0 && <p className="p-4 text-[15px]">{t('never')}</p>}
      {times.map(time => (
        <div key={time.gatheringId} className="flex flex-col gap-1 border-b border-[#edf2f7] px-4 py-3 last:border-b-0">
          <span className="text-[15px] font-semibold">{text.day(time.date)}</span>
          <span className="text-sm text-[#4a5568]">
            {text.place(time.placeName)} · {t('tutors', { count: time.tutorNames.length, names: format.list(time.tutorNames) })}
          </span>
          <span className="text-[13px] text-[#4a5568]">
            {time.withNames === null ? t('anotherCircle') : time.withNames.length ? t('with', { names: format.list(time.withNames) }) : t('alone')}
          </span>
        </div>
      ))}
    </Card>
  );
}
