import { useFormatter, useTranslations } from 'next-intl';
import type { MyCircle } from '@/lib/clusterNotebook/types';
import Card from './Card';
import { CompletedMark } from './CircleView';
import { SrpDot } from './SrpMarks';
import { useText } from './useText';

/** Who is on the circle now, tutors first, the caller as "you". */
export function MyCircleRoster({ circle }: { circle: MyCircle }) {
  const t = useTranslations('study');
  const people = [...circle.roster].sort((a, b) => Number(b.role === 'tutor') - Number(a.role === 'tutor'));
  return (
    <Card title={t('participants')}>
      <ul>
        {people.map((p, i) => (
          <li key={`${p.displayName}-${i}`} className="flex min-h-11 items-center border-b border-[#edf2f7] px-4 py-2 text-[15px] last:border-b-0">
            <span className="flex flex-col">
              <span>
                {p.isYou ? <strong>{t('you')}</strong> : p.displayName}<SrpDot inSrp={p.inSrp} />
                {p.role === 'tutor' && <span className="text-[13px] text-[#4a5568]"> · {t('tutorRole')}</span>}
              </span>
              <CompletedMark completed={p.completed} suspended={circle.summary.suspended} />
            </span>
          </li>
        ))}
      </ul>
      {circle.rosterOthers > 0 && <p className="border-t border-[#edf2f7] px-4 py-3 text-[13px] text-[#4a5568]">{t('others', { count: circle.rosterOthers })}</p>}
    </Card>
  );
}

/** Its gatherings, newest first: date, sections, whether the caller came, and who came. */
export function MyCircleGatherings({ circle }: { circle: MyCircle }) {
  const t = useTranslations('study');
  const text = useText();
  const format = useFormatter();
  return (
    <Card title={t('gatherings')}>
      {circle.gatherings.length === 0 && <p className="p-4 text-[15px]">{t('noGatherings')}</p>}
      <ul>
        {circle.gatherings.map((g, i) => {
          const names = g.attendees.map(p => (p.isYou ? t('you') : p.displayName));
          if (g.attendeesOthers > 0) names.push(t('cameOthers', { count: g.attendeesOthers }));
          return (
            <li key={`${g.date}-${i}`} className="flex flex-col gap-[2px] border-b border-[#edf2f7] px-4 py-[10px] last:border-b-0">
              <span className="flex justify-between gap-2 text-[15px]">
                <span><span className="font-semibold">{text.day(g.date)}</span> · {text.sections(g.sections)}</span>
                <span role="img" aria-label={g.youCame ? t('youCame') : t('youMissed')} title={g.youCame ? t('youCame') : t('youMissed')}
                  className={`shrink-0 font-bold ${g.youCame ? 'text-[#276749]' : 'text-[#4a5568]'}`}>
                  {g.youCame ? '✓' : '–'}
                </span>
              </span>
              {names.length > 0 && <span className="text-[13px] text-[#4a5568]">{t('came', { names: format.list(names) })}</span>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
