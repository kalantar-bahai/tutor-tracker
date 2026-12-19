'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { MyParticipant } from '@/lib/clusterNotebook/types';
import { nameMatches } from '@/lib/search';
import Card from './Card';
import { useText } from './useText';

export default function ParticipantList({ people }: { people: MyParticipant[] }) {
  const t = useTranslations('home');
  const text = useText();
  const [search, setSearch] = useState('');
  const found = people.filter(p => nameMatches(p.displayName, search));
  return (
    <Card title={t('participants')}>
      {people.length === 0 ? <p className="p-4 text-[15px]">{t('noParticipants')}</p> : (
        <div className="flex flex-col gap-1 px-4 py-3">
          <label htmlFor="find" className="text-[13px] text-[#4a5568]">{t('find')}</label>
          <input id="find" type="search" autoComplete="off" value={search} onChange={e => setSearch(e.target.value)}
            placeholder={t('findPlaceholder')} className="field h-11" />
        </div>
      )}
      <p role="status" className={people.length > 0 && found.length === 0 ? 'px-4 pb-4 text-[15px]' : 'sr-only'}>
        {search && t('foundCount', { count: found.length })}
      </p>
      {found.map(p => (
        <Link key={p.id} href={`/people/${encodeURIComponent(p.id)}`}
          className="flex min-h-11 items-center justify-between gap-2 border-t border-[#edf2f7] px-4 py-3 text-[15px]">
          <span>{p.displayName}</span>
          <span className="shrink-0 text-[13px] text-[#4a5568]">
            {p.circles.length === 1 ? text.place(p.circles[0].placeName) : t('circleCount', { count: p.circles.length })} ›
          </span>
        </Link>
      ))}
    </Card>
  );
}
