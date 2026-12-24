'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Member, MyParticipant } from '@/lib/clusterNotebook/types';
import { nameMatches } from '@/lib/search';
import { useViewState } from '@/lib/viewState';
import Card from './Card';
import { SrpDot } from './SrpMarks';

/** The caller's participants; `unheld` are those cluster-notebook doesn't hold, listed without a progress page. */
export default function ParticipantList({ people, unheld }: { people: MyParticipant[]; unheld: Member[] }) {
  const t = useTranslations('home');
  const [search, setSearch] = useViewState('mine.participantSearch', '');
  const found = people.filter(p => nameMatches(p.displayName, search));
  const unheldFound = unheld.filter(p => nameMatches(p.displayName, search));
  return (
    <Card title={t('participants')}>
      {people.length + unheld.length === 0 ? <p className="p-4 text-[15px]">{t('noParticipants')}</p> : (
        <div className="flex flex-col gap-1 px-4 py-3">
          <label htmlFor="find" className="text-[13px] text-[#4a5568]">{t('find')}</label>
          <input id="find" type="search" autoComplete="off" value={search} onChange={e => setSearch(e.target.value)}
            placeholder={t('findPlaceholder')} className="field h-11" />
        </div>
      )}
      <p role="status" className={people.length + unheld.length > 0 && found.length + unheldFound.length === 0 ? 'px-4 pb-4 text-[15px]' : 'sr-only'}>
        {search && t('foundCount', { count: found.length + unheldFound.length })}
      </p>
      {found.map(p => (
        <Link key={p.individualId} href={`/people/${encodeURIComponent(p.individualId)}`}
          className="flex min-h-11 items-center justify-between gap-2 border-t border-[#edf2f7] px-4 py-3 text-[15px]">
          <span>{p.displayName}<SrpDot inSrp={p.inSrp} /></span>
          <span className="shrink-0 text-[13px] text-[#4a5568]">
            {p.circles.length === 1 ? p.circles[0].title : t('circleCount', { count: p.circles.length })} ›
          </span>
        </Link>
      ))}
      {unheldFound.length > 0 && (
        <div className="border-t border-[#edf2f7] px-4 py-3">
          <p className="text-[13px] text-[#4a5568]">{t('unheld')}</p>
          <ul className="pt-1 text-[15px]">{unheldFound.map(p => <li key={p.attendeeKey} className="py-1">{p.displayName}</li>)}</ul>
        </div>
      )}
    </Card>
  );
}
