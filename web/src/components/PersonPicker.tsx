'use client';

import type { PersonPickerProps } from '@kalantar-bahai/activity-ui';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { findPeople } from '@/lib/activityClient';
import type { FoundPerson } from '@/lib/clusterNotebook/types';
import type { Problem } from '@/lib/problem';

/** People shown per search; one more is asked for, to know there are others. */
export const SHOWN = 20;
/** Typing settles for this long before a search. */
const WAIT_MS = 250;

type Found = { people: FoundPerson[]; more: boolean } | { problem: Problem };

/**
 * Finding a person to put on a new circle (the activity screens' PersonPicker, until activity-ui #3 has its own): a
 * search box, and the people of the place's cluster by name, with their place and age group to tell same-named people
 * apart. A tap picks one and clears the search. Who is found is cluster-notebook's answer.
 */
export default function PersonPicker({ owner, onPick, placeholder }: PersonPickerProps) {
  const t = useTranslations('picker');
  const problems = useTranslations('problem');
  const place = 'place' in owner ? owner.place : null;
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const words = search.trim();

  useEffect(() => {
    if (!place || words.length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      findPeople(place, words, SHOWN + 1, abort.signal).then(answer => {
        setFound(answer.problem ? { problem: answer.problem } : { people: answer.data.people.slice(0, SHOWN), more: answer.data.people.length > SHOWN });
      }, () => {});
    }, WAIT_MS);
    return () => { clearTimeout(timer); abort.abort(); setFound(null); };
  }, [place, words]);

  const details = (p: FoundPerson) => [p.placeName, p.ageCategory && t(`age.${p.ageCategory}`)].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-col">
      <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={placeholder} aria-label={t('label')}
        autoComplete="off" className="min-h-11 rounded-[6px] border border-[#a0aec0] px-[10px] text-base" />
      <div aria-live="polite">
        {words.length >= 2 && !found && <p className="py-2 text-[13px] text-[#4a5568]">{t('searching')}</p>}
        {found && 'problem' in found && <p role="alert" className="py-2 text-sm text-[#9b2c2c]">{problems(found.problem)}</p>}
        {found && 'people' in found && found.people.length === 0 && <p className="py-2 text-[13px] text-[#4a5568]">{t('none')}</p>}
      </div>
      {found && 'people' in found && found.people.map(p => (
        <button key={p.id} type="button" aria-label={t('add', { name: p.name })} onClick={() => { onPick({ id: p.id, name: p.name }); setSearch(''); }}
          className="flex min-h-11 flex-col items-start justify-center border-b border-[#edf2f7] py-2 text-left">
          <span className="text-[15px]">{p.name}</span>
          {details(p) && <span className="text-[13px] text-[#4a5568]">{details(p)}</span>}
        </button>
      ))}
      {found && 'people' in found && found.more && <p className="py-2 text-[13px] text-[#4a5568]">{t('more')}</p>}
    </div>
  );
}
