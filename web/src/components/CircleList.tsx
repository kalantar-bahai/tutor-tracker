import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { CircleSummary } from '@/lib/clusterNotebook/types';
import Card from './Card';
import { useText } from './useText';

export default function CircleList({ circles }: { circles: CircleSummary[] }) {
  const t = useTranslations('home');
  const text = useText();
  return (
    <Card title={t('circles')}>
      {circles.length === 0 && <p className="p-4 text-[15px]">{t('noCircles')}</p>}
      {circles.map(c => (
        <Link key={c.id} href={`/circles/${encodeURIComponent(c.id)}/gatherings/new`}
          className="flex flex-col gap-1 border-b border-[#edf2f7] px-4 py-[14px] last:border-b-0">
          <span className="flex justify-between gap-2">
            <span className="text-base font-semibold">{t('bookTitle', { name: c.book.name, title: c.book.title })}</span>
            <span className="shrink-0 text-[13px] font-semibold text-[#2c5282]">{t('record')} ›</span>
          </span>
          <span className="text-sm text-[#4a5568]">{text.place(c.placeName)} · {t('participantCount', { count: c.participantCount })}</span>
          <span className="text-[13px] text-[#4a5568]">
            {c.lastGathering
              ? t('lastGathering', { date: text.day(c.lastGathering.date), sections: text.sections(c.lastGathering.sections) })
              : t('noGatherings')}
          </span>
        </Link>
      ))}
    </Card>
  );
}
